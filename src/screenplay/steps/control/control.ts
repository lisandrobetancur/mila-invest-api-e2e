import { type Activity } from '@serenity-js/core';

import type { CountryCode } from '../../tasks';
import { FreezePrice, ForceMarket, ResetData, RestoreControl, StopClock } from '../../tasks';

/**
 * Steps that prepare the API itself (clock, markets, prices, data) for the
 * serial specs. Each task verifies its own call (status and schema).
 */
export const ControlSteps = {
    clockStoppedAt: (instant: string): Activity[] => [StopClock.at(instant)],

    clockMovedMinutesAhead: (minutes: number): Activity[] => [StopClock.minutesFromNow(minutes)],

    marketFollowingTradingHours: (country: CountryCode): Activity[] => [ForceMarket.of(country).toFollowTradingHours()],

    priceFrozen: (instrument: string, price: string): Activity[] => [FreezePrice.of(instrument).at(price)],

    dataReset: (): Activity[] => [ResetData()],

    /** For the `afterEach` of the serial specs: clock, markets and the given prices back to normal. */
    restored: (...frozenPrices: string[]): Activity[] => [RestoreControl(...frozenPrices)],
};
