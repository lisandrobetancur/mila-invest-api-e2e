/**
 * Generates `src/screenplay/contract/*.generated.ts` from the API contract
 * (`${MILA_API_PATH}/docs/openapi.json`), one file per domain so no file grows
 * with the whole API.
 *
 * ```bash
 * npm run contract:sync    # regenerates the files
 * npm run contract:check   # regenerates in memory and fails if any differs (runs in CI)
 * ```
 *
 * The files:
 *
 * - `<domain>.generated.ts` (`auth`, `account`, `order`, `portfolio`, `market`,
 *   `platform`): `<Domain>Responses`, one zod schema per successful response
 *   with a body of that domain's operations (see `DOMAINS`);
 * - `common.generated.ts`: the shared component schemas (`ProblemSchema`, the
 *   body of every error) and `ErrorCodes` / `FieldErrorCodes`;
 * - `requests.generated.ts`: `RequestBody<'…'>` and `Query<'…'>`, the types of
 *   each operation's body and query;
 * - `contract.generated.ts`: re-exports all of them, plus `Schemas`, every
 *   response schema by operation name.
 *
 * What comes from the contract, and from nowhere else:
 *
 * - the response schemas, plus `Problem` (the body of every error);
 * - `ErrorCodes` and `FieldErrorCodes`: the enums of `Problem`;
 * - `RequestBody<'…'>` and `Query<'…'>`: types of each operation's body and
 *   query, so the interactions don't write them by hand.
 *
 * The API is the single source of truth: if a shape changes, the suite finds
 * out here and not halfway through a scenario. The paths are not generated:
 * they live in `src/api/paths.ts`, written by hand.
 */
import { readdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { env } from '../src/config/env';

const SOURCE = resolve(process.cwd(), env.milaApiPath, 'docs/openapi.json');
const TARGET_DIR = resolve(process.cwd(), 'src/screenplay/contract');
const GENERATED = /\.generated\.ts$/;

/**
 * The domain of each operation, by the first segment of its path (after
 * `/api/v1`). A new segment fails the sync until it is mapped here.
 */
const DOMAINS: Record<string, string> = {
    auth: 'Auth',
    me: 'Auth',
    accounts: 'Account',
    orders: 'Order',
    portfolio: 'Portfolio',
    transactions: 'Portfolio',
    dashboard: 'Portfolio',
    instruments: 'Market',
    meta: 'Market',
    _testing: 'Platform',
    health: 'Platform',
};
const PREFIX = '/api/v1';
const METHODS = ['get', 'post', 'put', 'patch', 'delete'] as const;

// ---------- the subset of OpenAPI 3.0 the API uses ----------

interface JsonSchema {
    type?: string;
    properties?: Record<string, JsonSchema>;
    required?: string[];
    additionalProperties?: boolean | JsonSchema;
    items?: JsonSchema;
    enum?: unknown[];
    nullable?: boolean;
    pattern?: string;
    minimum?: number;
    maximum?: number;
    minLength?: number;
    maxLength?: number;
    maxItems?: number;
    anyOf?: JsonSchema[];
    oneOf?: JsonSchema[];
    $ref?: string;
    description?: string;
}

interface Parameter {
    in: 'path' | 'query' | 'header';
    name: string;
    required?: boolean;
    schema?: JsonSchema;
}

interface Operation {
    summary?: string;
    security?: unknown[];
    parameters?: Parameter[];
    requestBody?: { content?: Record<string, { schema?: JsonSchema }> };
    responses: Record<string, { content?: Record<string, { schema?: JsonSchema }> }>;
}

interface OpenApi {
    info: { title: string; version: string };
    paths: Record<string, Partial<Record<(typeof METHODS)[number], Operation>>>;
    components?: { schemas?: Record<string, JsonSchema> };
}

// ---------- names ----------

const pascal = (text: string): string =>
    text
        .split(/[^A-Za-z0-9]+/)
        .filter(Boolean)
        .map((part) => part[0]!.toUpperCase() + part.slice(1))
        .join('');

/** `POST /api/v1/accounts/{currency}/deposits` → `postAccountsByCurrencyDeposits`. */
const operationName = (method: string, path: string): string => {
    const segments = path
        .replace(PREFIX, '')
        .split('/')
        .filter(Boolean)
        .map((segment) => {
            const param = /^\{(.+)\}$/.exec(segment);
            return param ? `By${pascal(param[1]!)}` : pascal(segment);
        });
    return method + segments.join('');
};

const literal = (value: unknown): string => JSON.stringify(value);

const propertyKey = (name: string): string => (/^[A-Za-z_$][A-Za-z0-9_$]*$/.test(name) ? name : literal(name));

const indent = (text: string, levels = 1): string =>
    text
        .split('\n')
        .map((line) => (line === '' ? line : '    '.repeat(levels) + line))
        .join('\n');

const refName = (ref: string): string => {
    const name = ref.split('/').at(-1);
    if (name === undefined) throw new Error(`Invalid $ref: ${ref}`);
    return name;
};

// ---------- responses → zod ----------

const toZod = (schema: JsonSchema): string => {
    if (schema.$ref) return `${refName(schema.$ref)}Schema`;

    let code: string;
    const variants = schema.anyOf ?? schema.oneOf;
    if (variants) {
        code = `z.union([${variants.map(toZod).join(', ')}])`;
    } else if (schema.enum && schema.enum.every((value) => typeof value === 'string')) {
        code = `z.enum([${schema.enum.map(literal).join(', ')}])`;
    } else {
        switch (schema.type) {
            case 'object':
                code = zodObject(schema);
                break;
            case 'array': {
                code = `z.array(${toZod(schema.items ?? {})})`;
                if (schema.maxItems !== undefined) code += `.max(${schema.maxItems})`;
                break;
            }
            case 'string': {
                code = 'z.string()';
                if (schema.pattern !== undefined) code += `.regex(new RegExp(${literal(schema.pattern)}))`;
                if (schema.minLength !== undefined) code += `.min(${schema.minLength})`;
                if (schema.maxLength !== undefined) code += `.max(${schema.maxLength})`;
                break;
            }
            case 'integer':
            case 'number': {
                code = schema.type === 'integer' ? 'z.number().int()' : 'z.number()';
                if (schema.minimum !== undefined) code += `.min(${schema.minimum})`;
                if (schema.maximum !== undefined) code += `.max(${schema.maximum})`;
                break;
            }
            case 'boolean':
                code = 'z.boolean()';
                break;
            case undefined:
                code = 'z.unknown()';
                break;
            default:
                throw new Error(`Schema type not supported by sync-contract: ${schema.type}`);
        }
    }
    return schema.nullable ? `${code}.nullable()` : code;
};

const zodObject = (schema: JsonSchema): string => {
    const required = new Set(schema.required ?? []);
    const entries = Object.entries(schema.properties ?? {}).map(([name, property]) => {
        const value = toZod(property);
        return `${propertyKey(name)}: ${required.has(name) ? value : `${value}.optional()`},`;
    });
    const factory = schema.additionalProperties === false ? 'z.strictObject' : 'z.object';
    if (entries.length === 0) return `${factory}({})`;
    return `${factory}({\n${indent(entries.join('\n'))}\n})`;
};

// ---------- bodies and queries → TypeScript types ----------

/**
 * Request bodies carry `anyOf`s that Joi generates for conditional rules (the
 * document depending on the country). The type keeps what the top level
 * declares (`type: string`): the API validates the fine-grained rule.
 */
const toTs = (schema: JsonSchema): string => {
    if (schema.$ref) return refName(schema.$ref);
    let code: string;
    if (schema.enum && schema.enum.length > 0 && schema.type !== undefined) {
        code = schema.enum.map(literal).join(' | ');
    } else {
        switch (schema.type) {
            case 'object': {
                const required = new Set(schema.required ?? []);
                const entries = Object.entries(schema.properties ?? {}).map(
                    ([name, property]) =>
                        `${propertyKey(name)}${required.has(name) ? '' : '?'}: ${toTs(property)};`,
                );
                code = entries.length === 0 ? 'Record<string, never>' : `{\n${indent(entries.join('\n'))}\n}`;
                break;
            }
            case 'array':
                code = `Array<${toTs(schema.items ?? {})}>`;
                break;
            case 'string':
                code = 'string';
                break;
            case 'integer':
            case 'number':
                code = 'number';
                break;
            case 'boolean':
                code = 'boolean';
                break;
            default:
                code = 'unknown';
        }
    }
    return schema.nullable ? `${code} | null` : code;
};

// ---------- operations ----------

interface Endpoint {
    name: string;
    path: string;
    responseSchema: JsonSchema | undefined;
    bodySchema: JsonSchema | undefined;
    querySchema: JsonSchema | undefined;
}

const collect = (openapi: OpenApi): Endpoint[] => {
    const endpoints: Endpoint[] = [];
    for (const path of Object.keys(openapi.paths).sort()) {
        const operations = openapi.paths[path]!;
        for (const method of METHODS) {
            const operation = operations[method];
            if (!operation) continue;

            const statuses = Object.keys(operation.responses).map(Number).sort((a, b) => a - b);
            const success = statuses.find((status) => status >= 200 && status < 300);
            if (success === undefined) throw new Error(`${method.toUpperCase()} ${path} declares no successful response`);

            const parameters = operation.parameters ?? [];
            const query = parameters.filter((parameter) => parameter.in === 'query');
            const querySchema: JsonSchema | undefined =
                query.length === 0
                    ? undefined
                    : {
                          type: 'object',
                          properties: Object.fromEntries(query.map((parameter) => [parameter.name, parameter.schema ?? {}])),
                          required: query.filter((parameter) => parameter.required).map((parameter) => parameter.name),
                      };

            endpoints.push({
                name: operationName(method, path),
                path,
                responseSchema: operation.responses[String(success)]?.content?.['application/json']?.schema,
                bodySchema: operation.requestBody?.content?.['application/json']?.schema,
                querySchema,
            });
        }
    }
    return endpoints;
};

// ---------- render ----------

const domainOf = (endpoint: Endpoint): string => {
    const segment = endpoint.path.replace(PREFIX, '').split('/').find(Boolean) ?? '';
    const domain = DOMAINS[segment];
    if (domain === undefined) {
        throw new Error(`${endpoint.path}: no domain for '${segment}'. Map it in DOMAINS (scripts/sync-contract.ts).`);
    }
    return domain;
};

const header = (openapi: OpenApi, what: string): string =>
    [
        '/**',
        ` * ${what}`,
        ' *',
        ' * GENERATED by `scripts/sync-contract.ts` from',
        ' * `mila-invest-api/docs/openapi.json`. **Do not edit by hand.**',
        ' * `npm run contract:sync` regenerates it, `npm run contract:check` fails if it is stale.',
        ' *',
        ` * ${openapi.info.title} ${openapi.info.version}.`,
        ' */',
        '/* eslint-disable */',
    ].join('\n');

/** The generated files, by file name. */
export const generate = (openapi: OpenApi): Map<string, string> => {
    const endpoints = collect(openapi);
    const components = openapi.components?.schemas ?? {};
    const problem = components.Problem;
    if (!problem?.properties) throw new Error('The contract does not define components.schemas.Problem');

    const errorCodes = problem.properties.code?.enum ?? [];
    const fieldCodes = problem.properties.errors?.items?.properties?.code?.enum ?? [];
    const componentNames = Object.keys(components).sort();
    const files = new Map<string, string>();
    const file = (name: string, ...blocks: string[]) => files.set(name, `${blocks.join('\n\n')}\n`);

    // ---------- common: shared components and error codes ----------
    file(
        'common.generated.ts',
        header(openapi, 'The schemas every domain shares (`Problem`, the body of every error) and its error codes.'),
        "import { z } from 'zod';",
        ...componentNames.map((name) => `export const ${name}Schema = ${toZod(components[name]!)};`),
        [
            'export const ErrorCodes = [',
            indent(errorCodes.map((code) => `${literal(code)},`).join('\n')),
            '] as const;',
            'export type ErrorCode = (typeof ErrorCodes)[number];',
            '',
            'export const FieldErrorCodes = [',
            indent(fieldCodes.map((code) => `${literal(code)},`).join('\n')),
            '] as const;',
            'export type FieldErrorCode = (typeof FieldErrorCodes)[number];',
        ].join('\n'),
    );

    // ---------- one file per domain: its response schemas ----------
    const withResponse = endpoints.filter((endpoint) => endpoint.responseSchema !== undefined);
    const domains = [...new Set(withResponse.map(domainOf))].sort();
    for (const domain of domains) {
        const entries = withResponse
            .filter((endpoint) => domainOf(endpoint) === domain)
            .map((endpoint) => `${endpoint.name}: ${toZod(endpoint.responseSchema!)},`);
        const body = entries.join('\n');
        const used = componentNames.filter((name) => new RegExp(`\\b${name}Schema\\b`).test(body));
        file(
            `${domain.toLowerCase()}.generated.ts`,
            header(openapi, `The successful response body of each ${domain} operation that returns one.`),
            [
                "import { z } from 'zod';",
                ...(used.length === 0 ? [] : [`import { ${used.map((name) => `${name}Schema`).join(', ')} } from './common.generated';`]),
            ].join('\n'),
            [`export const ${domain}Responses = {`, indent(body), '} as const;'].join('\n'),
        );
    }

    // ---------- requests: bodies and queries ----------
    const withBody = endpoints.filter((endpoint) => endpoint.bodySchema !== undefined);
    const withQuery = endpoints.filter((endpoint) => endpoint.querySchema !== undefined);
    file(
        'requests.generated.ts',
        header(openapi, 'The types of the request body and the query params of each operation.'),
        [
            '/** The request body of each operation that accepts one. */',
            'export interface RequestBodies {',
            indent(withBody.map((endpoint) => `${endpoint.name}: ${toTs(endpoint.bodySchema!)};`).join('\n')),
            '}',
            '',
            'export type RequestBody<N extends keyof RequestBodies> = RequestBodies[N];',
        ].join('\n'),
        [
            '/** The query params of each operation that accepts any. */',
            'export interface QueryParams {',
            indent(withQuery.map((endpoint) => `${endpoint.name}: ${toTs(endpoint.querySchema!)};`).join('\n')),
            '}',
            '',
            'export type Query<N extends keyof QueryParams> = QueryParams[N];',
        ].join('\n'),
    );

    // ---------- the entry point ----------
    const responses = domains.map((domain) => `${domain}Responses`);
    file(
        'contract.generated.ts',
        header(openapi, `The contract's entry point: re-exports every generated file. ${endpoints.length} operations.`),
        [
            "import { ProblemSchema } from './common.generated';",
            ...domains.map((domain) => `import { ${domain}Responses } from './${domain.toLowerCase()}.generated';`),
        ].join('\n'),
        [
            "export * from './common.generated';",
            "export * from './requests.generated';",
            ...domains.map((domain) => `export * from './${domain.toLowerCase()}.generated';`),
        ].join('\n'),
        [
            '/** Every successful response schema by operation name, plus `Problem`. */',
            'export const Schemas = {',
            indent([...responses.map((name) => `...${name},`), 'Problem: ProblemSchema,'].join('\n')),
            '} as const;',
        ].join('\n'),
    );

    return files;
};

const main = (): void => {
    const openapi = JSON.parse(readFileSync(SOURCE, 'utf8')) as OpenApi;
    const generated = generate(openapi);
    const existing = readdirSync(TARGET_DIR).filter((name) => GENERATED.test(name));
    const stale = existing.filter((name) => !generated.has(name));

    if (!process.argv.includes('--check')) {
        for (const [name, content] of generated) writeFileSync(resolve(TARGET_DIR, name), content);
        for (const name of stale) unlinkSync(resolve(TARGET_DIR, name));
        console.log(`contract:sync — ${generated.size} files regenerated in ${TARGET_DIR} from ${SOURCE}`);
        return;
    }

    const differing = [...generated].filter(([name, content]) => {
        try {
            return readFileSync(resolve(TARGET_DIR, name), 'utf8') !== content;
        } catch {
            return true; // Not committed: counts as stale.
        }
    });
    if (differing.length === 0 && stale.length === 0) {
        console.log('contract:check — the contract is up to date.');
        return;
    }
    console.error(
        [
            'contract:check — the generated contract does not match',
            `  ${SOURCE}`,
            ...differing.map(([name]) => `  differs: src/screenplay/contract/${name}`),
            ...stale.map((name) => `  no longer generated: src/screenplay/contract/${name}`),
            'The API changed its contract. Run `npm run contract:sync`, review the diff and',
            'adjust the interactions and questions that use what changed.',
        ].join('\n'),
    );
    process.exitCode = 1;
};

main();
