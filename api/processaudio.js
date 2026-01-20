import { writeFile } from "fs/promises";
import formidable from "formidable";
import OpenAI from "openai";

// Initialize OpenAI
const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

// Vercel config to disable default body parser
export const config = {
  api: {
    bodyParser: false
  }
};

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).send("Method Not Allowed");
  }

  const form = new formidable.IncomingForm();

  form.parse(req, async (err, fields, files) => {
    if (err) return res.status(500).send("Error parsing audio");

    const audioFile = files.file;
    const tempPath = audioFile.filepath;

    try {
      // 1️⃣ Speech-to-Text using Whisper
      const transcription = await openai.audio.transcriptions.create({
        file: tempPath,
        model: "whisper-1"
      });

      const rawText = transcription.text;

      // 2️⃣ Correct disfluencies using GPT
      const prompt = `Convert this text to fluent speech, remove stutters and fillers:\n${rawText}`;
      const gptResponse = await openai.chat.completions.create({
        model: "gpt-4o-mini",
        messages: [{ role: "user", content: prompt }],
        temperature: 0
      });

      const fluentText = gptResponse.choices[0].message.content;

      // 3️⃣ Convert fluent text to speech (TTS)
      const ttsResponse = await openai.audio.speech.create({
        model: "gpt-4o-mini-tts",
        voice: "alloy",
        input: fluentText
      });

      // Save TTS output
      const outputPath = `/tmp/fluent_audio.mp3`;
      await writeFile(outputPath, Buffer.from(await ttsResponse.arrayBuffer()));

      // Vercel serves audio from URL (for prototype, we can encode base64)
      const audioBase64 = ttsResponse.toString("base64");

      res.status(200).json({
        fluent_text: fluentText,
        audio_url: `data:audio/mp3;base64,${audioBase64}`
      });
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: "AI processing failed" });
    }
  });
}
