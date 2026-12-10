# Current inventory and retained history

The owner may set `Settings.current_inventory_unit_ids` to an exact semicolon-separated list of Units IDs. Read the complete Units and Settings first; resolve once using the shared `desk-report/scripts/lib/current-inventory.cjs`. Absence keeps generic behavior. Present blank, malformed, duplicated, missing or ambiguous IDs stop current stock claims and new suggestions; route owner setup without falling back to all Units or clearing a saved budget flag from a failed match.

Pass fresh Settings as the third argument to `matchUnits(units,buyer,settings)`. Only selected current rows supply inventory, type/price bounds, offers and stock measures. All rows remain available for a named unit, existing buyer holds, holder/deposit facts and historical events. A retained training unit is labeled Earlier practice when surfaced and is never a new offer. A request concerning an existing earlier-practice hold still resolves its original unit ID; never guess a real lot equivalent or alter past evidence.

When preparing report snapshots, include `settings.current_inventory_unit_ids` verbatim if present; omit it when absent. Never omit or null-fill a present malformed value to bypass validation. Report current stock and public inventory cards use selected IDs. Historical activity, transaction evidence and buyer/partner reports retain original units and events; the report explicitly states that distinction. `unit_count` carries current catalog total plus a separate retained-legacy count when scoped, without adding legacy or sold-before-tracking cells to current stock.

Only authenticated owner setup may preview/save this setting, after every selected Units row exists and is verified. Empty selection is not a deletion plan. Preserve all existing history and reconcile missing units with the owner.

Training inventory receipts are unsupported in the client distribution; retain historical records and require verified live inventory.
