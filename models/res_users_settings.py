from odoo import fields, models


class ResUsersSettings(models.Model):
    _inherit = "res.users.settings"

    # {"sale.order": 620, "sale.order:viewer": 900}: the width in pixels a user dragged the chatter
    # column of the forms of a model to, and the one for while a file is shown over that column
    form_chatter_widths = fields.Json(string="Widths of the Chatter Column")
