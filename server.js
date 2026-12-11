
const express = require("express");
const cors = require("cors");
const { GoogleGenAI } = require("@google/genai");

const app = express();

app.use(cors());
app.use(express.json({ limit: "15mb" }));

const PORT = process.env.PORT || 10000;

app.get("/", (req, res) => {
  res.json({
    status: "OK",
    message: "FilsMarket Gemini Server fonctionne."
  });
});

app.post("/scanner", async (req, res) => {
  try {
    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      return res.status(500).json({
        success: false,
        message: "La clé GEMINI_API_KEY manque sur Render."
      });
    }

    const imageBase64 = req.body.imageBase64;
    const mimeType = req.body.mimeType || "image/jpeg";

    if (!imageBase64) {
      return res.status(400).json({
        success: false,
        message: "Aucune image reçue."
      });
    }

    const imageData = imageBase64.replace(
      /^data:image\/\w+;base64,/,
      ""
    );

    const ai = new GoogleGenAI({ apiKey: apiKey });

    const response = await ai.models.generateContent({
      model: "gemini-3.8-flash",
      contents: [
        {
          role: "user",
          parts: [
            {
              text:
                "Analyse cette photo d'un registre de dépôts manuscrit. " +
                "Repère chaque ligne et extrais uniquement trois champs : " +
                "telephone, montant et beneficiaire. " +
                "Ne devine jamais les caractères illisibles : mets une chaîne vide. " +
                "Ignore les titres et les lignes barrées si elles sont clairement barrées. " +
                "Retourne uniquement un JSON valide sous cette forme : " +
                '{"transactions":[{"telephone":"","montant":"","beneficiaire":""}]}'
            },
            {
              inlineData: {
                mimeType: mimeType,
                data: imageData
              }
            }
          ]
        }
      ],
      config: {
        responseMimeType: "application/json"
      }
    });

    const texte = response.text || "";
    const resultat = JSON.parse(texte);

    return res.json({
      success: true,
      transactions: resultat.transactions || []
    });

  } catch (error) {
    console.error("Erreur scanner Gemini :", error);

    return res.status(500).json({
      success: false,
      message: "Impossible d'analyser cette image.",
      detail: error.message
    });
  }
});

app.listen(PORT, () => {
  console.log("FilsMarket Gemini Server démarré sur le port " + PORT);
});
