from odoo.tests import TransactionCase, tagged


@tagged("post_install", "-at_install")
class TestChatterWidths(TransactionCase):

    def test_widths_are_kept_per_user(self):
        Settings = self.env["res.users.settings"]
        user = self.env["res.users"].create({"name": "Breite", "login": "breite@example.com"})
        other = self.env["res.users"].create({"name": "Andere", "login": "andere@example.com"})
        settings = Settings._find_or_create_for_user(user)
        self.assertFalse(settings._res_users_settings_format()["form_chatter_widths"])

        widths = {"sale.order": 620, "sale.order:viewer": 900}
        changed = settings.set_res_users_settings({"form_chatter_widths": widths})
        self.assertEqual(changed["form_chatter_widths"], widths)
        # what the web client gets with the page
        self.assertEqual(settings._res_users_settings_format()["form_chatter_widths"], widths)
        self.assertFalse(Settings._find_or_create_for_user(other)._res_users_settings_format()["form_chatter_widths"])

        # the standard width again for one form: its entry is gone
        settings.set_res_users_settings({"form_chatter_widths": {"sale.order:viewer": 900}})
        self.assertEqual(settings.form_chatter_widths, {"sale.order:viewer": 900})
