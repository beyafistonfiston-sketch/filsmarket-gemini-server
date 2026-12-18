
const express = require("express");
const cors = require("cors");
const { GoogleGenAI } = require("@google/genai");

const app = express();
const PORT = process.env.PORT || 10000;

app.use(cors());
app.use(express.json({ limit: "15mb" }));

const ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY
});

app.get("/", (req, res) => {
    res.json({
        status: "OK",
        message: "FilsMarket Gemini Server fonctionne."
    });
});

app.post("/scanner", async (req, res) => {
    try {
        const imageBase64 = req.body.imageBase64;
        const mimeType = req.body.mimeType || "image/jpeg";

        if (!imageBase64) {
            return res.status(400).json({
                success: false,
                message: "Aucune image reçue."
            });
        }

        const prompt = `
Tu es un assistant spécialisé dans la lecture de feuilles manuscrites.

La feuille contient un tableau avec trois colonnes :
1. Téléphone du bénéficiaire
2. Montant du dépôt
3. Nom du bénéficiaire

MISSION :
- Lis toutes les lignes de transactions du tableau.
- Respecte l'ordre des lignes.
- N'ignore JAMAIS une ligne parce qu'elle est barrée.
- Une ligne clairement barrée doit être conservée avec "annulee": true.
- Une ligne non barrée doit avoir "annulee": false.
- Ne confonds pas les titres des colonnes avec des transactions.
- Ne crée aucune transaction qui n'existe pas.
- Si un caractère est illisible, laisse la valeur concernée vide.
- Le téléphone doit être retourné comme texte.
- Le montant doit contenir uniquement les chiffres, sans FC ni séparateur.
- Le nom doit être retourné comme texte.

Réponds uniquement avec un JSON valide selon cette structure :

{
  "transactions": [
    {
      "telephone": "",
      "montant": "",
      "beneficiaire": "",
      "annulee": false
    }
  ]
}
`;

        const result = await ai.models.generateContent({
            model: "gemini-3.8-flash",
            contents: [
                {
                    role: "user",
                    parts: [
                        { text: prompt },
                        {
                            inlineData: {
                                mimeType: mimeType,
                                data: imageBase64
                            }
                        }
                    ]
                }
            ],
            config: {
                responseMimeType: "application/json"
            }
        });

        const texte = result.text;

        if (!texte) {
            throw new Error("Gemini n'a retourné aucun résultat.");
        }

        const debut = texte.indexOf("{");
        const fin = texte.lastIndexOf("}");

        if (debut === -1 || fin === -1) {
            throw new Error("Réponse JSON invalide de Gemini.");
        }

        const donnees = JSON.parse(texte.substring(debut, fin + 1));

        if (!Array.isArray(donnees.transactions)) {
            throw new Error("Aucune liste de transactions trouvée.");
        }

        const transactions = donnees.transactions.map((t) => ({
            telephone: String(t.telephone || "").trim(),
            montant: String(t.montant || "").replace(/[^0-9]/g, ""),
            beneficiaire: String(t.beneficiaire || "").trim(),
            annulee: t.annulee === true
        }));

        return res.json({
            success: true,
            transactions: transactions
        });

    } catch (error) {
        console.error("Erreur scanner Gemini :", error);

        return res.status(500).json({
            success: false,
            message: "Erreur pendant l'analyse de la feuille.",
            error: error.message
        });
    }
});

app.listen(PORT, () => {
    console.log("FilsMarket Gemini Server démarré sur le port " + PORT);
});
