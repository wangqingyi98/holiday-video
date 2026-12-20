"""Wonderpost manual delivery desk. Only the operator can authorize an upload."""
import os
import queue
import re
import threading
import tkinter as tk
from email import policy
from email.parser import BytesParser
from pathlib import Path
from tkinter import filedialog, messagebox, ttk

try:
    import deliver
except (Exception, SystemExit):
    deliver = None


PLANS = {"single": "单份 Single · $4.99", "family": "家庭 Family · $7.99",
         "custom": "定制 Custom · $9.99 起"}
NAMES = ("Mia", "Avery", "Oliver", "Emma", "Noah", "Olivia", "Liam")
SCENES = ("在家帮忙", "收拾玩具", "勇敢尝试", "坚持努力", "平安夜", "轮流玩耍")
LABELS = {f"WB-{i}{j}": f"{name} · {scene}"
          for i, name in enumerate(NAMES, 1) for j, scene in enumerate(SCENES, 1)}
LANGUAGES = {"": "英语", "-ES": "西语", "-DE": "德语", "-JA": "日语"}
LABELS = {code + suffix: f"{lang} · {text}"
          for code, text in LABELS.items() for suffix, lang in LANGUAGES.items()}
ERRORS = {
    "issue": "生成未确认。请核对付款和文件，先查找已有草稿，避免重复上传。",
    "lookup": "无法读取有效草稿。请核对正式订单号、文件和交付状态。",
    "revoke": "撤销未确认。请检查网络和交付状态，暂勿转发链接。",
}


def valid_email(value):
    return len(value) <= 254 and re.fullmatch(r"[^@\s<>:,;/\\]+@[\w.-]+\.[\w-]+", value)


def read_draft(path, expected=None):
    """Never render HTML, follow links, or read attachments as the message body."""
    if not isinstance(path, Path) or path.suffix.lower() != ".eml" or not path.is_file():
        raise ValueError
    with path.open("rb") as stream:
        mail = BytesParser(policy=policy.default).parse(stream)
    to = mail["To"]
    if (mail.defects or len(mail.get_all("To", [])) != 1 or to.defects
            or len(to.addresses) != 1 or "Cc" in mail or "Bcc" in mail):
        raise ValueError
    recipient = to.addresses[0].addr_spec
    if not valid_email(recipient) or (expected and recipient.casefold() != expected.casefold()):
        raise ValueError
    part = mail.get_body(preferencelist=("plain",))
    if part is None or part.is_attachment():
        raise ValueError
    body = part.get_content().strip()
    if not body or part.defects:
        raise ValueError
    return recipient, body


class ManualHold(Exception):
    """Only fixed operator messages may reach the GUI."""


def reserve_standard(order, api=None):
    """Reserve untracked orders on explicit confirmation. Never steal a queued job."""
    unavailable = "云端状态未确认，已停止上传。请先检查网络和交付台账。"
    try:
        if api is None:
            from dispatch.operator_cli import request as api
        # Claim and inspect in a single serialized Durable Object operation.
        response = api("/hold", payload={"order": order, "onlyUntracked": True}, timeout=20)
        if response.status_code != 200:
            raise ValueError
        state = response.json()
        if not isinstance(state, dict):
            raise ValueError
    except (Exception, SystemExit) as exc:
        raise ManualHold(unavailable) from exc
    if state.get("receipt") or state.get("stage") == "accepted":
        raise ManualHold("此单已有发信回执。请核对 Resend 投递状态，不要重复发信。")
    if state.get("revoked") or state.get("stage") in ("revoking", "revoked") or state.get("reason") == "refund":
        raise ManualHold("此单已撤销、正在撤销或已退款，禁止重新交付。")
    if state.get("stage") in ("queued", "sending", "retry") or state.get("wait"):
        raise ManualHold("云端仍在处理或等待确认。请稍后查单，避免重复交付。")
    if state.get("issued"):
        raise ManualHold("云端已尝试发布。核对已寄记录后按手册恢复原草稿，不要重新上传。")
    if (state.get("stage") != "manual" or state.get("wait") != 0 or
            any(state.get(key) is not False for key in ("receipt", "revoked", "issued"))):
        raise ManualHold(unavailable)


def execute(action, order, results, request=None):
    """Worker thread. Only pass validated results or fixed error text back to Tk."""
    try:
        if action == "revoke":
            deliver.revoke(order)
            results.put((action, None, None, None))
            return
        if action == "issue":
            recipient, codes, custom = request
            if custom is None:
                reserve_standard(order)
            path = deliver.issue(order, recipient, codes, custom=custom, confirmed=True)
        elif action == "lookup":
            recipient = None
            path = deliver.lookup(order)
        else:
            raise ValueError
        actual, _ = read_draft(path, recipient)
        results.put((action, path, actual, None))
    except ManualHold as exc:
        results.put((action, None, None, str(exc)))
    except (Exception, SystemExit):
        results.put((action, None, None, ERRORS.get(action, "操作失败。")))


class Desk:
    def __init__(self, root):
        self.root = root
        root.title("Wonderpost · 礼物交付 / Gift desk")
        root.configure(bg="#f4f5f1")
        root.protocol("WM_DELETE_WINDOW", self.close)
        self.results = queue.Queue()
        self.busy = False
        self.draft = None
        self.controls = []
        self.order, self.email = tk.StringVar(), tk.StringVar()
        self.plan = tk.StringVar(value="single")
        self.custom_lang = tk.StringVar(value="en")
        self.codes = [tk.StringVar(), tk.StringVar()]
        self.name, self.video, self.card = tk.StringVar(), tk.StringVar(), tk.StringVar()
        self.checked = tk.BooleanVar()
        self.status, self.summary = tk.StringVar(), tk.StringVar()
        self.build()
        for var in (self.order, self.email, self.plan, self.custom_lang, *self.codes, self.name, self.video, self.card):
            var.trace_add("write", self.changed)
        self.checked.trace_add("write", self.buttons)
        self.changed()
        root.update_idletasks()
        root.minsize(720, min(root.winfo_reqheight(), root.winfo_screenheight() - 95))
        root.resizable(True, False)

    def build(self):
        style = ttk.Style(self.root)
        style.theme_use("clam")
        style.configure(".", font=("Microsoft YaHei UI", -14), foreground="#14382f",
                        background="#f4f5f1")
        style.configure("TEntry", padding=6, fieldbackground="white")
        style.configure("TButton", padding=(11, 7), background="#e0e9e5", borderwidth=0)
        style.configure("Primary.TButton", foreground="white", background="#146345")
        style.map("Primary.TButton", foreground=[("disabled", "#66726b")],
                  background=[("disabled", "#d8dfd9"), ("active", "#104531")])
        style.configure("Danger.TButton", foreground="#9d2c39", background="#fae7e7")
        style.configure("Hint.TLabel", foreground="#48665c", font=("Microsoft YaHei UI", -13))
        style.configure("Head.TLabel", font=("Microsoft YaHei UI", -21, "bold"))
        style.configure("Note.TLabel", background="#e1ebe5", padding=10)
        main = ttk.Frame(self.root, padding=(24, 17))
        main.pack(fill="both", expand=True)
        main.columnconfigure(1, weight=1)
        ttk.Label(main, text="Wonderpost  ·  礼物交付", style="Head.TLabel").grid(
            row=0, column=0, columnspan=2, sticky="w")
        ttk.Label(main, text="人工接管   /   Manual delivery", style="Hint.TLabel").grid(
            row=0, column=2, columnspan=2, sticky="e")
        ttk.Label(main, text="新标准单由云端自动发信。仅在已核款且确认未寄时处理定制、旧单或异常。",
                  style="Hint.TLabel").grid(row=1, column=0, columnspan=4, sticky="w", pady=(4, 12))
        self.entry(main, self.order, "正式订单号  ID", 2).focus_set()
        self.button(main, "查找草稿", self.lookup).grid(row=2, column=2, padx=(8, 4))
        self.button(main, "撤销链接", self.revoke, "Danger.TButton").grid(row=2, column=3)
        self.entry(main, self.email, "成人邮箱  Email", 3, span=3)
        plans = ttk.Frame(main)
        plans.grid(row=4, column=0, columnspan=4, sticky="ew", pady=(13, 9))
        for key, text in PLANS.items():
            option = ttk.Radiobutton(plans, text=text, variable=self.plan, value=key)
            option.pack(side="left", padx=(0, 26))
            self.controls.append(option)
        self.stock, self.custom = ttk.Frame(main), ttk.Frame(main)
        for frame in (self.stock, self.custom):
            frame.columnconfigure(1, weight=1)
            frame.grid(row=5, column=0, columnspan=4, sticky="ew")
        self.entry(self.stock, self.codes[0], "选择码 1  Code", 0)
        self.second = self.entry(self.stock, self.codes[1], "选择码 2  Code", 1)
        ttk.Label(self.stock, text="英语 WB-11，西语 -ES，德语 -DE，日语 -JA。请保留完整后缀。",
                  style="Hint.TLabel").grid(row=2, column=0, columnspan=2, sticky="w", pady=4)
        self.entry(self.custom, self.name, "定制名  Name", 0)
        langs = ttk.Frame(self.custom)
        langs.grid(row=0, column=2, padx=(10, 0))
        for code, label in (("en", "英"), ("es", "西"), ("de", "德"), ("ja", "日")):
            option = ttk.Radiobutton(langs, text=label, variable=self.custom_lang, value=code)
            option.pack(side="left", padx=(0, 4))
            self.controls.append(option)
        for row, var, ext in ((1, self.video, "mp4"), (2, self.card, "pdf")):
            label = "成片  MP4" if row == 1 else "卡片  PDF"
            self.entry(self.custom, var, label, row, readonly=True)
            self.button(self.custom, "选择文件", lambda v=var, e=ext: self.pick(v, e)).grid(
                row=row, column=2, padx=(8, 0))
        ttk.Label(main, textvariable=self.summary, wraplength=640, style="Note.TLabel").grid(
            row=6, column=0, columnspan=4, sticky="ew", pady=(10, 12))
        verify = ttk.Checkbutton(main, variable=self.checked, text=(
            "我已在 Waffo 正式后台核对订单号、成人邮箱、实付金额和币种，确认已支付且未退款。\n"
            "我已核对素材授权、姓名、内容和交付对象，并确认可以上传交付。"))
        verify.grid(row=7, column=0, columnspan=4, sticky="w")
        self.controls.append(verify)
        self.generate = self.button(main, "上传并生成邮件草稿   /   Create draft", self.issue,
                                    "Primary.TButton")
        self.generate.grid(row=8, column=0, columnspan=4, sticky="ew", pady=(14, 6))
        ttk.Label(main, text="仅生成本地 .eml。发送前请再检查收件人及链接。此工具不会发送邮件。",
                  style="Hint.TLabel").grid(row=9, column=0, columnspan=4, sticky="w")
        ttk.Separator(main).grid(row=10, column=0, columnspan=4, sticky="ew", pady=13)
        ttk.Label(main, textvariable=self.status, wraplength=640).grid(
            row=11, column=0, columnspan=4, sticky="w", pady=(0, 10))
        actions = ttk.Frame(main)
        actions.grid(row=12, column=0, columnspan=4, sticky="ew")
        self.outputs = []
        for text, kind in (("打开草稿", "open"), ("打开文件夹", "folder"), ("复制邮件正文", "copy")):
            button = self.button(actions, text, lambda k=kind: self.use(k))
            button.pack(side="left", padx=(0, 7))
            self.outputs.append(button)
        self.button(actions, "清空表单", self.clear).pack(side="right")

    def entry(self, parent, var, label, row, span=1, readonly=False):
        ttk.Label(parent, text=label, width=17).grid(row=row, column=0, sticky="w")
        field = ttk.Entry(parent, textvariable=var, width=44, state="readonly" if readonly else "normal")
        field.grid(row=row, column=1, columnspan=span, sticky="ew", pady=3)
        self.controls.append(field)
        return field

    def button(self, parent, text, command, style="TButton"):
        button = ttk.Button(parent, text=text, command=command, style=style)
        self.controls.append(button)
        return button

    def pick(self, var, ext):
        path = filedialog.askopenfilename(parent=self.root, filetypes=[(ext.upper(), f"*.{ext}")])
        if path:
            var.set(path)

    def selected_codes(self):
        return [v.get().strip().upper() for v in self.codes[:2 if self.plan.get() == "family" else 1]]

    def changed(self, *_):
        self.draft = None
        self.checked.set(False)
        plan = self.plan.get()
        if plan == "custom":
            self.stock.grid_remove()
            self.custom.grid()
            label = {"en": "英语", "es": "西语", "de": "德语", "ja": "日语"}[self.custom_lang.get()]
            detail = f"{label}邮件与来电页 · " + (self.name.get().strip() or "自行选取同语言视频和卡片")
        else:
            self.custom.grid_remove()
            self.stock.grid()
            detail = "   /   ".join(LABELS.get(c, "请核对选择码") for c in self.selected_codes())
        recipient = self.email.get().strip()
        self.summary.set(f"{PLANS[plan]} USD    |    {detail}\n收件人   {recipient if valid_email(recipient) else '待填写'}")
        self.status.set("尚未打开草稿。" if deliver else "交付模块加载失败，请检查安装和本机配置。")
        self.buttons()

    def buttons(self, *_):
        for widget in self.controls:
            widget.state(["disabled" if self.busy or deliver is None else "!disabled"])
        if self.plan.get() != "family":
            self.second.state(["disabled"])
        if not self.checked.get():
            self.generate.state(["disabled"])
        if not self.draft:
            for widget in self.outputs:
                widget.state(["disabled"])

    def clear(self):
        if not self.busy:
            for v in (self.order, self.email, *self.codes, self.name, self.video, self.card):
                v.set("")
            self.custom_lang.set("en")
            self.plan.set("single")

    def order_id(self):
        if self.busy or deliver is None:
            return None
        value = self.order.get().strip()
        if not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9_-]{5,79}", value):
            self.status.set("请填写 6–80 位正式订单号，以字母或数字开头，可含横线和下划线。")
            return None
        return value

    def issue(self):
        order = self.order_id()
        if not order or not self.checked.get():
            return
        recipient = self.email.get().strip()
        if not valid_email(recipient):
            self.status.set("请核对成人收件邮箱，只能填写一个邮箱。")
            return
        plan = self.plan.get()
        custom = None
        if plan == "custom":
            name = self.name.get().strip()
            if not name or any(c in name for c in "\r\n:/\\@"):
                self.status.set("请填写定制名字。")
                return
            video, card = Path(self.video.get()), Path(self.card.get())
            try:
                ready = all(path.is_absolute() and path.suffix.lower() == suffix and path.is_file()
                            for path, suffix in ((video, ".mp4"), (card, ".pdf")))
            except OSError:
                ready = False
            if not ready:
                self.status.set("请选择本机已审核的 MP4 视频和 PDF 卡片。")
                return
            codes = []
            lang = self.custom_lang.get()
            if not deliver.valid_name(name, lang):
                self.status.set("请核对语言和名字，最长 24 字。日语还可以使用假名或汉字。")
                return
            custom = {"name": name, "video": str(video), "card": str(card), "lang": lang}
            detail = f"{name} · 邮件和来电页 {lang.upper()}，请确认成片与卡片语言一致\n{video.name}\n{card.name}"
        else:
            codes = self.selected_codes()
            if not all(c in LABELS for c in codes):
                self.status.set("请核对完整选择码，例如 WB-11 或 WB-11-JA。")
                return
            if len(codes) == 2 and codes[0][5:] != codes[1][5:]:
                self.status.set("家庭套装请使用同一语言的两个不同名字。")
                return
            if len(codes) == 2 and codes[0][3] == codes[1][3]:
                self.status.set("家庭套装的两个名字必须不同。")
                return
            detail = "\n".join(f"{c}   {LABELS[c]}" for c in codes)
        guard = ("仅处理已确认未寄的旧单或异常单。未进入云端队列的此单将锁定为人工处理。\n"
                 if custom is None else "")
        if messagebox.askyesno("确认上传", f"{order}\n{recipient}\n{PLANS[plan]} USD\n{detail}\n\n"
                               f"{guard}确认上传这些文件并生成本地草稿？不会发送邮件。",
                               parent=self.root, default="no"):
            self.start("issue", order, (recipient, codes, custom))

    def lookup(self):
        order = self.order_id()
        if order:
            self.start("lookup", order)

    def revoke(self):
        order = self.order_id()
        if order and messagebox.askyesno("撤销交付链接", f"订单 {order}\n\n"
                        "此操作会使该订单的交付链接失效，无法收回已下载的文件。确认撤销？",
                        default="no", icon="warning", parent=self.root):
            self.start("revoke", order)

    def start(self, action, order, request=None):
        self.busy, self.draft = True, None
        self.checked.set(False)
        self.status.set({"issue": "正在上传并生成草稿…", "lookup": "正在查找草稿…",
                         "revoke": "正在撤销链接…"}[action])
        try:
            threading.Thread(target=execute, args=(action, order, self.results, request),
                             daemon=False).start()
        except Exception:
            self.busy = False
            self.status.set("无法启动交付任务，请检查本机状态。")
            self.buttons()
            return
        self.root.after(100, self.poll)

    def poll(self):
        try:
            action, path, recipient, error = self.results.get_nowait()
        except queue.Empty:
            self.root.after(100, self.poll)
            return
        self.busy = False
        if error:
            self.status.set(error)
        elif action == "revoke":
            self.status.set("已撤销链接。请勿再使用此前的草稿或剪贴板内容。")
        else:
            self.email.set(recipient)
            self.draft = path, recipient
            if action == "lookup":
                self.summary.set("已查到现有草稿。上方选项只用于新建，原订单内容请以草稿为准。")
            self.status.set(f"草稿收件人   {recipient}   ·   仅供核对，工具未发信。")
        self.buttons()

    def use(self, kind):
        if self.busy or not self.draft:
            return
        path, recipient = self.draft
        try:
            _, body = read_draft(path, recipient)
            if kind == "copy":
                self.root.clipboard_clear()
                self.root.clipboard_append(body)
                self.status.set("已复制包含私密链接的邮件正文。请仅粘贴给核验过的成人收件人。")
            else:
                os.startfile(str(path.parent if kind == "folder" else path))
        except Exception:
            self.status.set("无法读取或打开草稿。请查找有效草稿并检查默认邮件应用。")

    def close(self):
        if self.busy:
            self.status.set("任务尚未完成，请稍候再关闭窗口。")
            return
        self.root.destroy()


if __name__ == "__main__":
    app = tk.Tk()
    Desk(app)
    app.mainloop()
