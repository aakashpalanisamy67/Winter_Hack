from pathlib import Path
import re
import tkinter as tk
from tkinter import messagebox
from zipfile import ZipFile, ZIP_DEFLATED

folder = Path(__file__).resolve().parent


def build(api, pool, client, output):
    if not re.fullmatch(r"https://[a-z0-9]+\.execute-api\.ap-south-1\.amazonaws\.com", api):
        raise ValueError("Copy ViteApi from the Mumbai stack without a trailing slash.")
    if not re.fullmatch(r"ap-south-1_[a-zA-Z0-9]+", pool):
        raise ValueError("Check VitePool.")
    if not re.fullmatch(r"[a-z0-9]{1,128}", client):
        raise ValueError("Check ViteClient.")
    with ZipFile(folder / "site-base.zip") as src, ZipFile(output, "w", ZIP_DEFLATED) as dst:
        for name in src.namelist():
            data = src.read(name)
            if name.endswith((".html", ".js")):
                data = data.replace(b"https://example.execute-api.ap-south-1.amazonaws.com", api.encode())
                data = data.replace(b"ap-south-1_Example", pool.encode()).replace(b"example123", client.encode())
            dst.writestr(name, data)


if __name__ == "__main__":
    window = tk.Tk()
    window.title("Sorted | Amplify deployment")
    tk.Label(window, text="Paste the three public CloudFormation outputs for Mumbai.").pack(pady=12)
    fields = []
    for key in ("ViteApi", "VitePool", "ViteClient"):
        tk.Label(window, text=key).pack(anchor="w", padx=20)
        field = tk.Entry(window, width=70)
        field.pack(padx=20, pady=5)
        fields.append(field)

    def save():
        output = folder / "website.zip"
        try:
            build(*(field.get().strip() for field in fields), output)
        except Exception as error:
            messagebox.showerror("Cannot create ZIP", str(error))
        else:
            messagebox.showinfo("Upload this file to Amplify", str(output))

    tk.Button(window, text="Create website.zip", command=save).pack(pady=15)
    window.mainloop()
