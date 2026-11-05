import { useEffect, useRef, useState } from 'react';

/**
 * Thin wrapper around the browser's speech recognition.
 * Listens continuously until the user presses stop (or the browser times out on silence),
 * so a pause mid-sentence doesn't cut the request short. The full transcript is handed
 * back once listening ends.
 */
export default function useSpeechRecognition(onFinish) {
  const [isSupported, setIsSupported] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [interimText, setInterimText] = useState('');
  const finalTextRef = useRef('');
  const recognitionRef = useRef(null);
  const onFinishRef = useRef(onFinish);

  useEffect(() => {
    onFinishRef.current = onFinish;
  }, [onFinish]);

  useEffect(() => {
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Recognition) return;

    setIsSupported(true);
    const recognition = new Recognition();
    recognition.lang = 'en-US';
    recognition.continuous = true;
    recognition.interimResults = true;

    recognition.onresult = (event) => {
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const result = event.results[i];
        if (result.isFinal) {
          finalTextRef.current = `${finalTextRef.current} ${result[0].transcript}`.trim();
        } else {
          interim += result[0].transcript;
        }
      }
      setInterimText([finalTextRef.current, interim].filter(Boolean).join(' '));
    };

    recognition.onend = () => {
      setIsListening(false);
      setInterimText('');
      const text = finalTextRef.current.trim();
      finalTextRef.current = '';
      if (text) onFinishRef.current?.(text);
    };

    recognition.onerror = () => {
      setIsListening(false);
      setInterimText('');
      finalTextRef.current = '';
    };

    recognitionRef.current = recognition;

    return () => {
      recognition.onresult = null;
      recognition.onend = null;
      recognition.onerror = null;
      try {
        recognition.abort();
      } catch {
        // already stopped
      }
    };
  }, []);

  const start = () => {
    const recognition = recognitionRef.current;
    if (!recognition || isListening) return;
    finalTextRef.current = '';
    setInterimText('');
    try {
      recognition.start();
      setIsListening(true);
    } catch {
      setIsListening(false);
    }
  };

  const stop = () => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // already stopped
    }
  };

  return { isSupported, isListening, interimText, start, stop };
}