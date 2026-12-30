import { onMounted, onWillUnmount } from "@odoo/owl";
import { _t } from "@web/core/l10n/translation";
import { registry } from "@web/core/registry";
import { user } from "@web/core/user";
import { patch } from "@web/core/utils/patch";
import { FormRenderer } from "@web/views/form/form_renderer";

// A handle on the left edge of the chatter column of a form, to drag the column wider or
// narrower. With web_responsive, Odoo's file viewer lies over that column and takes its width
// from it; the viewer gets the same handle. It is one edge with one position: opening or
// closing a viewer leaves the column as wide as it was. Several viewers can lie over the
// column at once, one on top of the other (the PDF preview of a document and a file opened
// from the chatter each have their own): every one of them gets the handle.

const SETTING = "form_chatter_widths";
// what dragging leaves to the column and to the form, in pixels
const MIN_COLUMN = 320;
const MIN_FORM = 480;
const ASIDE = ".o-mail-Form-chatter.o-aside";
const COLUMN = `.o_form_view ${ASIDE}`;
const SIDE_VIEWER = ".o-FileViewerContainer.o-FileViewerContainer__minimized";
const HANDLE = "o_form_chatter_splitter";
// the width the preview of sale_pdf_preview kept in the browser before this module
const OLD_KEY = "sale_pdf_preview.width";

// the forms on the page that are not in a dialog, the one shown last at the end
const forms = [];
let applied = 0;
let scheduled = false;

function sideViewers() {
    return [...document.querySelectorAll(SIDE_VIEWER)];
}

function widths() {
    return user.settings?.[SETTING] || {};
}

/** The entry of the form on the page: one width per model. */
function currentKey() {
    const form = forms[forms.length - 1];
    return form ? form.model : null;
}

function store(key, width) {
    const next = { ...widths() };
    if (width) {
        next[key] = width;
    } else {
        delete next[key];
    }
    // at once for this page, and with the user for the next ones
    user.updateUserSettings(SETTING, next);
    user.setUserSettings(SETTING, next).catch(() => {});
}

function setColumnWidth(width) {
    document.body.classList.toggle("o_form_chatter_resized", Boolean(width));
    if (width) {
        document.body.style.setProperty("--form-chatter-width", `${width}px`);
    } else {
        document.body.style.removeProperty("--form-chatter-width");
    }
}

/** Lets the form and the file viewer measure again after the column changed. */
function layoutChanged() {
    window.dispatchEvent(new Event("resize"));
}

function makeHandle() {
    const handle = document.createElement("div");
    handle.className = HANDLE;
    handle.title = _t("Drag to change the width, double-click for the standard width");
    handle.addEventListener("pointerdown", (ev) => onDown(ev, handle));
    handle.addEventListener("dblclick", () => {
        const key = currentKey();
        if (key) {
            store(key, 0);
            refresh();
        }
    });
    return handle;
}

function onDown(ev, handle) {
    const column = document.querySelector(COLUMN);
    const key = currentKey();
    if (ev.button !== 0 || !column || !key) {
        return;
    }
    ev.preventDefault();
    // the pointer stays with the handle, also over the frame of a PDF
    handle.setPointerCapture(ev.pointerId);
    document.body.classList.add("o_form_chatter_dragging");
    const viewers = sideViewers();
    const box = handle.parentElement.getBoundingClientRect();
    const grip = ev.clientX - box.left;
    const available = column.parentElement.clientWidth;
    let width = 0;
    const onMove = (moveEv) => {
        const wanted = box.right - moveEv.clientX + grip;
        width = Math.round(Math.max(MIN_COLUMN, Math.min(wanted, available - MIN_FORM)));
        applied = width;
        setColumnWidth(width);
        for (const viewer of viewers) {
            viewer.style.setProperty("--o-FileViewerContainer-width", `${width}px`);
        }
    };
    let done = false;
    // also when the handle leaves the page under the pointer (its viewer was closed, the form
    // was drawn again): the drag ends, and the page does not stay in its dragging state
    const onUp = () => {
        if (done) {
            return;
        }
        done = true;
        for (const type of ["pointermove", "pointerup", "pointercancel", "lostpointercapture"]) {
            handle.removeEventListener(type, type === "pointermove" ? onMove : onUp);
        }
        document.body.classList.remove("o_form_chatter_dragging");
        if (width) {
            store(key, width);
            layoutChanged();
        }
        schedule();
    };
    handle.addEventListener("pointermove", onMove);
    handle.addEventListener("pointerup", onUp);
    handle.addEventListener("pointercancel", onUp);
    handle.addEventListener("lostpointercapture", onUp);
}

/** Puts the handles where they belong and gives the column the width remembered for its form. */
function refresh() {
    scheduled = false;
    if (document.body.classList.contains("o_form_chatter_dragging")) {
        return;
    }
    const column = document.querySelector(COLUMN);
    // a handle whose column went below the form (narrow window) or whose viewer fills the
    // screen now has nothing to drag
    for (const handle of document.querySelectorAll(`.${HANDLE}`)) {
        const parent = handle.parentElement;
        if (!column || !(parent.matches(ASIDE) || parent.matches(SIDE_VIEWER))) {
            handle.remove();
        }
    }
    for (const parent of column ? [column, ...sideViewers()] : []) {
        if (!parent.querySelector(`:scope > .${HANDLE}`)) {
            parent.appendChild(makeHandle());
        }
    }
    const key = column && currentKey();
    const width = (key && widths()[key]) || 0;
    if (width !== applied) {
        applied = width;
        setColumnWidth(width);
        layoutChanged();
    }
}

function schedule() {
    if (!scheduled) {
        scheduled = true;
        requestAnimationFrame(refresh);
    }
}

patch(FormRenderer.prototype, {
    setup() {
        super.setup();
        if (this.env.inDialog) {
            return;
        }
        const form = {};
        onMounted(() => {
            form.model = this.props.record.resModel;
            forms.push(form);
            schedule();
        });
        onWillUnmount(() => {
            const index = forms.indexOf(form);
            if (index >= 0) {
                forms.splice(index, 1);
            }
            schedule();
        });
    },
});

export const formChatterSplitterService = {
    start() {
        // The column comes and goes with the width of the window and with the record, the viewer
        // with a click on a file: whatever changes on the page, the handles are looked after.
        new MutationObserver(schedule).observe(document.body, {
            childList: true,
            subtree: true,
            attributes: true,
            attributeFilter: ["class"],
        });
        // Widths from before: version 20.0.1.0 kept a second width per model for while a file
        // was shown ("<model>:viewer"), and the preview of sale_pdf_preview kept one in the
        // browser. Both become the one width of their model where that has none yet.
        const next = { ...widths() };
        let changed = false;
        for (const key of Object.keys(next)) {
            if (key.endsWith(":viewer")) {
                const model = key.slice(0, -":viewer".length);
                next[model] = next[model] || next[key];
                delete next[key];
                changed = true;
            }
        }
        try {
            const old = parseInt(window.localStorage.getItem(OLD_KEY));
            if (old) {
                for (const model of ["sale.order", "account.move"]) {
                    next[model] = next[model] || old;
                }
                window.localStorage.removeItem(OLD_KEY);
                changed = true;
            }
        } catch {
            // the width of the old preview is then not taken over
        }
        if (changed) {
            user.updateUserSettings(SETTING, next);
            user.setUserSettings(SETTING, next).catch(() => {});
        }
    },
};

registry.category("services").add("form_chatter_splitter", formChatterSplitterService);
