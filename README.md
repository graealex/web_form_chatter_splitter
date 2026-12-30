# Forms: Adjustable Width of the Chatter Column

On a wide screen Odoo shows the chatter beside the form, in a column of fixed width. With this module the left edge
of that column can be dragged with the mouse: wider for reading long messages, narrower to give the form more room.
A double-click on the edge brings the standard width back.

The width is remembered per kind of record (quotations, invoices, contacts, ...) and per user, so it is the same on
every computer the user works at.

## With web_responsive

With the OCA module `web_responsive`, a file opened from the chatter is shown over the chatter column instead of over
the whole screen. The edge of that viewer can be dragged in the same way. It has a width of its own per kind of
record, so a PDF can be shown wide while the chatter alone stays narrow.

## Limits

- The edge can be dragged only where the chatter stands beside the form. On a narrower window Odoo puts it below
  the form.
- At least 480 pixels stay for the form and 320 for the column.

## Tests

`odoo-bin -d <test database> -u web_form_chatter_splitter --test-tags /web_form_chatter_splitter --stop-after-init`
