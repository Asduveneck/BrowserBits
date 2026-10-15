# @browserbits/blocker-dnr

`declarativeNetRequest` adapter for `@browserbits/blocker-core` rule templates.
The emitted rules use only features Chrome 116+ and Firefox 113+ share
(regexFilter, regexSubstitution with `\0`, session-rule tabIds). Apps shape the
core's plan (priorities, extra rules) and pass the result here; the browser API
calls themselves stay in each app.

| Function                      | Contract                                                                                          |
| ----------------------------- | ------------------------------------------------------------------------------------------------- |
| `toDnrRules(plan)`            | Convert dynamic/session templates to DNR rules with stable hashed IDs. Throws on an ID collision. |
| `diffRules(previous, next)`   | Return `{ removeRuleIds, addRules }` comparing full rule bodies, ignoring key order.              |
| `validatedDestination(input)` | Accept only HTTP(S) URLs without credentials; returns the normalized href.                        |

Redirects go to the template's destination with the blocked URL appended as its
fragment (`<page>#<url>`). The blocked page reads it back with
`validatedDestination`, and the worker must still check the sender and policy.
