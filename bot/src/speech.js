// Речь через OpenAI: распознавание голосовых (иврит) и озвучка правильного ответа мужским голосом.
const VOICE_STYLE = 'Native Israeli Hebrew speaker, male. Speak modern Israeli Hebrew clearly, at a calm natural pace, like a friendly ulpan teacher.';
const SLOW_STYLE = 'Native Israeli Hebrew speaker, male. Speak modern Israeli Hebrew very slowly and clearly, with a short pause between words, for a beginner.';

export function openaiSpeech(env) {
  const key = env.OPENAI_API_KEY;
  if (!key) return null;
  const auth = { authorization: `Bearer ${key}` };
  return {
    canHear: true,
    canSpeak: true,
    async transcribe(blob) {
      const fd = new FormData();
      fd.append('file', blob, 'voice.ogg');
      fd.append('model', env.STT_MODEL || 'gpt-4o-transcribe');
      fd.append('language', 'he');
      // Подсказка: это ученик, записывай как сказано, без исправлений.
      fd.append('prompt', 'תמלול מילה במילה של משפט קצר בעברית מדוברת. לא לתקן שגיאות.');
      const r = await fetch('https://api.openai.com/v1/audio/transcriptions', { method: 'POST', headers: auth, body: fd });
      if (!r.ok) throw new Error(`распознавание ${r.status}: ${(await r.text()).slice(0, 150)}`);
      return (await r.json()).text || '';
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
