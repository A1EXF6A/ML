import pandas as pd


def actualizar_tiempo_abastecimiento(
    collection,
    archivo_csv="abastecimiento_tiempo.csv"
):
    # Verificar si ya existen documentos con Tiempo
    existe_tiempo = collection.count_documents(
        {"Tiempo": {"$exists": True}},
        limit=1
    )

    if existe_tiempo:
        return

    df = pd.read_csv(archivo_csv)

    for _, row in df.iterrows():

        tiempo = {
            "Fecha": str(row["Fecha"]),
            "Dia": int(row["Dia"]),
            "Semana": int(row["Semana"]),
            "Mes": int(row["Mes"]),
            "NombreMes": str(row["NombreMes"]),
            "Trimestre": int(row["Trimestre"]),
            "Anio": int(row["Anio"]),
            "EsFinDeSemana": bool(row["EsFinDeSemana"])
        }

        collection.update_one(
            {
                "AbastecimientoKey":
                int(row["AbastecimientoKey"])
            },
            {
                "$set": {
                    "Tiempo": tiempo
                }
            }
        )