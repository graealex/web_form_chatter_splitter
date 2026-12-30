from odoo import fields, models


class ResUsersSettings(models.Model):
    _inherit = "res.users.settings"

    # {"sale.order": 860, "res.partner": 620}: the width in pixels a user dragged the chatter
    # column of the forms of a model to
    form_chatter_widths = fields.Json(string="Widths of the Chatter Column")
