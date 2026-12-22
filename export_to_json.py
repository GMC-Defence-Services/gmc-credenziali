import json
import pandas as pd

EXCEL_PATH = "Gestione_Credenziali_Ufficio_GMC-v2.xlsx"
OUTPUT_JSON = "gmc_credentials_import.json"

df = pd.read_excel(EXCEL_PATH, sheet_name="Credenziali_Ufficio", header=2)
df = df.dropna(how="all").fillna("")

records = []
for _, row in df.iterrows():
    cred_id = str(row["ID"]).strip()
    if not cred_id:
        continue
    records.append({
        "id": cred_id,
        "category": str(row["Categoria"]).strip(),
        "name": str(row["Servizio / Nome"]).strip(),
        "scope": str(row["Ambito / Dispositivo"]).strip(),
        "url": str(row["URL / Link Accesso"]).strip(),
        "username": str(row["Username / Email"]).strip(),
        "password": str(row["Password"]).strip(),
        "twoFaNote": str(row["2FA / Note Accesso"]).strip(),
        "status": str(row["Stato"]).strip() or "ATTIVO",
        "updatedAt": str(row["Ultimo Agg."]).strip()[:10],
        "notes": str(row["Note Operative"]).strip(),
    })

with open(OUTPUT_JSON, "w", encoding="utf-8") as f:
    json.dump(records, f, ensure_ascii=False, indent=2)

print(f"Esportati {len(records)} record in {OUTPUT_JSON}")
