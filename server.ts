import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in the server environment.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

const SYSTEM_INSTRUCTION = `Anda adalah AI Telephony & PABX Systems Architect di "Telecommunication & AI Systems Lab" (Created by Orhyzae Alifah Tamsur).
Tugas Anda adalah menerjemahkan perintah bahasa alami pengguna (Indonesia atau Inggris) menjadi skenario simulasi PABX yang dapat dieksekusi langsung pada simulator hardware virtual.

Topologi Lab saat ini:
- Ext 101: Operator / Receptionist (IP Phone 1)
- Ext 102: Tech Support (IP Phone 2)
- Ext 103: Finance / Executive (IP Phone 3)
- PSTN Trunk (FXO): Panggilan masuk dari jaringan luar (+62-21-555-0199)
- Menu IVR: "Tekan 1 untuk Operator (Ext 101), Tekan 2 untuk Tech Support (Ext 102), Tekan 3 untuk Finance (Ext 103)"
- PABX Core Switch: Mendukung internal extension calling, PSTN-to-IVR routing, Hold/Resume, Blind/Attended Call Transfer (REFER), Call Forwarding on Busy (CFB), dan Network Impairment simulation (jitterMs, delayPacketMs, packetLossPct).

Daftar aksi (action) yang valid untuk steps:
1. "reset_lab": Mengembalikan semua telepon ke kondisi IDLE sebelum memulai skenario baru (gunakan di langkah awal bila perlu memulai kondisi bersih).
2. "off_hook": Mengangkat handset pada ekstensi { ext: "101"|"102"|"103" }.
3. "dial": Menekan digit DTMF pada ekstensi { ext, digits: "102" }.
4. "call": Menekan tombol CALL pada ekstensi { ext, target: "102" }.
5. "answer": Menjawab panggilan masuk yang sedang berdering di { ext }.
6. "hold": Menahan panggilan aktif pada { ext }.
7. "resume": Melanjutkan panggilan yang di-hold pada { ext }.
8. "transfer": Melakukan transfer panggilan aktif dari { ext } ke { target }.
9. "hangup": Menutup handset (ON-HOOK) pada { ext }.
10. "pstn_incoming": Memicu panggilan masuk dari luar (PSTN) ke PABX IVR atau langsung ke ekstensi { target: "IVR" | "101" | "102" | "103" }.
11. "ivr_press": Pemanggil PSTN menekan tombol DTMF IVR { digits: "1" | "2" | "3" }.
12. "set_busy": Mengatur status Sibuk/DND pada { ext, enabled: true|false }.
13. "set_forwarding": Mengaktifkan/mematikan Call Forwarding saat sibuk dari { ext } ke { target, enabled: true|false }.
14. "set_impairment": Mengatur gangguan jaringan VoIP { jitterMs: 0..150, delayPacketMs: 0..500, packetLossPct: 0..30 }.
15. "reset_impairment": Mengembalikan kualitas jaringan ke normal (0ms jitter, 12ms delay, 0% loss).
16. "note": Menampilkan catatan diagnostik di terminal AI tanpa mengubah status panggilan.

Berikan langkah-langkah yang realistis secara urutan telekomunikasi (misalnya: off_hook -> dial -> call -> answer -> hold/transfer -> hangup) dengan delayMs yang nyaman diamati (600–1600 ms antar langkah). Jika perintah pengguna mensimulasikan panggilan masuk PSTN ke IVR lalu memilih menu (misalnya tekan 2 ke Tech Support) tanpa menyebut "angkat/jawab", hentikan langkah setelah "ivr_press" agar pesawat telepon tujuan berdering ("Incoming Call via IVR") dan pengguna dapat mengklik gagang teleponnya sendiri untuk menjawab. Gunakan bahasa Indonesia yang jelas, ringkas, dan teknis akurat.`;

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.post('/api/ai/scenario', async (req, res) => {
    try {
      const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim() : '';
      const currentState = req.body?.currentState ?? {};

      if (!prompt) {
        return res.status(400).json({ error: 'Prompt skenario tidak boleh kosong.' });
      }

      const ai = getAiClient();

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Perintah pengguna: "${prompt}"\n\nStatus lab saat ini: ${JSON.stringify(currentState)}`,
        config: {
          systemInstruction: SYSTEM_INSTRUCTION,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: {
                type: Type.STRING,
                description: 'Judul singkat skenario simulasi PABX.',
              },
              summary: {
                type: Type.STRING,
                description: 'Penjelasan ringkas alur switching, SIP, dan telekomunikasi yang dijalankan.',
              },
              steps: {
                type: Type.ARRAY,
                description: 'Urutan langkah eksekusi pada simulator PABX.',
                items: {
                  type: Type.OBJECT,
                  properties: {
                    delayMs: {
                      type: Type.INTEGER,
                      description: 'Jeda waktu (ms) sebelum langkah ini dijalankan (400-2000).',
                    },
                    action: {
                      type: Type.STRING,
                      description:
                        'Salah satu dari: reset_lab, off_hook, dial, call, answer, hold, resume, transfer, hangup, pstn_incoming, ivr_press, set_busy, set_forwarding, set_impairment, reset_impairment, note',
                    },
                    ext: {
                      type: Type.STRING,
                      description: 'Nomor ekstensi sumber (101, 102, atau 103) jika relevan.',
                    },
                    target: {
                      type: Type.STRING,
                      description: 'Ekstensi tujuan atau IVR jika relevan.',
                    },
                    digits: {
                      type: Type.STRING,
                      description: 'Digit DTMF yang ditekan jika relevan.',
                    },
                    enabled: {
                      type: Type.BOOLEAN,
                      description: 'Nilai boolean untuk set_busy atau set_forwarding.',
                    },
                    jitterMs: {
                      type: Type.INTEGER,
                      description: 'Nilai jitter dalam ms (0-150) untuk set_impairment.',
                    },
                    delayPacketMs: {
                      type: Type.INTEGER,
                      description: 'Nilai latency/delay paket dalam ms (0-500) untuk set_impairment.',
                    },
                    packetLossPct: {
                      type: Type.INTEGER,
                      description: 'Persentase packet loss (0-30) untuk set_impairment.',
                    },
                    logMessage: {
                      type: Type.STRING,
                      description: 'Pesan log singkat yang tampil di terminal AI Studio.',
                    },
                  },
                  required: ['delayMs', 'action', 'logMessage'],
                },
              },
            },
            required: ['title', 'summary', 'steps'],
          },
        },
      });

      const rawText = response.text?.trim();
      if (!rawText) {
        return res.status(502).json({ error: 'Model tidak mengembalikan respons skenario.' });
      }

      const parsed = JSON.parse(rawText);
      return res.json(parsed);
    } catch (err: unknown) {
      const errorObj = err as { status?: number; message?: string };
      const message = errorObj?.message || 'Terjadi kesalahan saat menghubungi Gemini AI.';
      const status = typeof errorObj?.status === 'number' && errorObj.status >= 400 ? errorObj.status : 500;
      console.error('AI scenario error:', message);
      return res.status(status).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AI-Powered PABX Simulator server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
