// Речь через OpenAI: распознавание голосовых (иврит) и озвучка правильного ответа мужским голосом.
const VOICE_STYLE = 'Native Israeli Hebrew speaker, male. Speak modern Israeli Hebrew clearly, at a calm natural pace, like a friendly ulpan teacher.';
const SLOW_STYLE = 'Native Israeli Hebrew speaker, male. Speak modern Israeli Hebrew very slowly and clearly, with a short pause between words, for a beginner.';

const STYLES = {
  he: VOICE_STYLE,
  slow: SLOW_STYLE,
  ru: 'Native Russian speaker, male. Read the Russian text naturally and clearly, at a calm pace, like a friendly teacher giving a task. If there is a Hebrew phrase, read it in Hebrew.',
  en: 'Native English speaker, male. Read the English text naturally and clearly, at a calm pace, like a friendly teacher giving a task. If there is a Hebrew phrase, read it in Hebrew.',
};

export function openaiSpeech(env) {
  const key = env.OPENAI_API_KEY;
  if (!key) return null;
  const auth = { authorization: `Bearer ${key}` };
  return {
    canHear: true,
    canSpeak: true,
    async transcribe(blob, filename = 'voice.ogg') {
      const fd = new FormData();
      fd.append('file', blob, filename);
      fd.append('model', env.STT_MODEL || 'gpt-4o-transcribe');
      fd.append('language', 'he');
      // Подсказка: это ученик, записывай как сказано, без исправлений.
      fd.append('prompt', 'תמלול מילה במילה של משפט קצר בעברית מדוברת. לא לתקן שגיאות.');
      const r = await fetch('https://api.openai.com/v1/audio/transcriptions', { method: 'POST', headers: auth, body: fd });
      if (!r.ok) throw new Error(`распознавание ${r.status}: ${(await r.text()).slice(0, 150)}`);
      return (await r.json()).text || '';
    },
    // Для мини-аппа: mp3 (его играет любой браузер). style: he | slow | ru | en.
    async speakMp3(text, style) {
      const r = await fetch('https://api.openai.com/v1/audio/speech', {
        method: 'POST',
        headers: { ...auth, 'content-type': 'application/json' },
        body: JSON.stringify({
          model: env.TTS_MODEL || 'gpt-4o-mini-tts',
          voice: env.TTS_VOICE || 'onyx',
          input: text,
          instructions: STYLES[style] || VOICE_STYLE,
          response_format: 'mp3',
        }),
      });
      if (!r.ok) throw new Error(`озвучка ${r.status}: ${(await r.text()).slice(0, 150)}`);
      return r.arrayBuffer();
    },
    async speak(text, slow) {
      const r = await fetch('https://api.openai.com/v1/audio/speech', {
        method: 'POST',
        headers: { ...auth, 'content-type': 'application/json' },
        body: JSON.stringify({
          model: env.TTS_MODEL || 'gpt-4o-mini-tts',
          voice: env.TTS_VOICE || 'onyx',
          input: text,
          instructions: slow ? SLOW_STYLE : VOICE_STYLE,
          response_format: 'opus',
        }),
      });
      if (!r.ok) throw new Error(`озвучка ${r.status}: ${(await r.text()).slice(0, 150)}`);
      const buf = await r.arrayBuffer();
      // Голосовое сообщение Telegram — это OGG/Opus. Если пришло что-то другое — шлём как аудиофайл.
      const isOgg = new TextDecoder().decode(new Uint8Array(buf, 0, 4)) === 'OggS';
      return { kind: isOgg ? 'voice' : 'audio', blob: new Blob([buf], { type: isOgg ? 'audio/ogg' : 'audio/mpeg' }) };
    },
  };
}
