# Rule validation prototype (Review panel)

This is an HTML prototype of rule validation in the Review panel. It is built from branch `bc/4f03af1b-chat-planning`. Open `index.html` in a browser. It needs no server, build or install, and it does not use or change anything in `src/`.

- `styles/global.css` is a copy of `src/styles/global.css`, with the Syncfusion PDF viewer import removed. `styles/reference.css` is a straight copy of `src/styles/reference.css`.
- `styles/prototype.css` holds the only new styles. Rules marked `NEW` are what the implementation would add.
- `app.js` copies the product markup: the workspace header, Review Progress, Extraction Fields cards, the Rule Errors and Rule Warnings cards, and the Approve dialog. It checks rules the way `SchemaRules.cs` does. The server calls are simulated and listed in the "Server calls" box.

## Confirmed behaviours shown

| Query | Decision | Where to see it |
|---|---|---|
| Is a rule checked again after a correction? | Yes. The server checks the rules 400 ms after the reviewer stops typing, and fixed messages disappear. Required errors clear in the browser at once. | Type `50` and then `500` in Total Amount. Fill Tax Amount. |
| A rule names a field that was not extracted | That field gets an empty "Not extracted" card, and the rule message appears on that card. No "could not be evaluated" message is shown. | Total Amount card. |
| A missing value with `<`, `>`, `<=` or `>=` | The rule is skipped, the same as on the server. There is no per-rule skip or fail setting. | `TotalAmount > 100` stays silent until a value is entered. |
| Where messages appear | Option C. The message shows on the field card (red for an error, amber for a warning, labelled Business Rule). The summary cards stay, and each link jumps to its field. | Invoice Date, Net Amount and Total Amount cards. Summary links. |
| Approval | Errors need the override reason and the `Review.Override` permission. Warnings never block. | Approve. Use the banner checkbox to turn the permission off. |
