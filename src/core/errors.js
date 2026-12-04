// Errores amigables. La persona nunca ve un error técnico:
// cada código tiene un mensaje en español y en inglés con qué hacer.

export const ERROR_MESSAGES = {
  EMPTY_FILE: {
    es: 'El archivo está vacío. Vuelve a exportar el chat desde WhatsApp y súbelo otra vez.',
    en: 'The file is empty. Export the chat from WhatsApp again and upload it.',
  },
  NOT_A_CHAT: {
    es: 'Este archivo no parece un chat exportado de WhatsApp. En WhatsApp abre el chat › Exportar chat › Sin archivos multimedia, y sube el archivo que se genera.',
    en: "This file doesn't look like an exported WhatsApp chat. In WhatsApp open the chat › Export chat › Without media, and upload the file it creates.",
  },
  UNSUPPORTED_FILE: {
    es: 'Ese tipo de archivo no sirve. Sube el archivo .txt o .zip que te da WhatsApp al exportar el chat.',
    en: "That file type won't work. Upload the .txt or .zip file WhatsApp gives you when you export the chat.",
  },
  ZIP_WITHOUT_CHAT: {
    es: 'El .zip no contiene el chat. Asegúrate de exportarlo desde WhatsApp con "Sin archivos multimedia".',
    en: 'The .zip doesn\'t contain the chat. Make sure you export it from WhatsApp with "Without media".',
  },
  ZIP_UNREADABLE: {
    es: 'No pudimos abrir el .zip. Intenta exportar el chat otra vez, o descomprímelo y sube solo el archivo .txt.',
    en: "We couldn't open the .zip. Try exporting the chat again, or unzip it and upload only the .txt file.",
  },
  TOO_FEW_MESSAGES: {
    es: 'Este chat tiene muy pocos mensajes para crear tu historia. Prueba con una conversación más larga.',
    en: 'This chat has too few messages to create your story. Try a longer conversation.',
  },
  ONE_PERSON: {
    es: 'Solo encontramos mensajes de una persona. Para tu historia necesitamos un chat con al menos dos personas.',
    en: 'We only found messages from one person. Your story needs a chat with at least two people.',
  },
  FILE_TOO_LARGE: {
    es: 'El archivo es demasiado grande. Exporta el chat "Sin archivos multimedia" para que pese menos.',
    en: 'The file is too large. Export the chat "Without media" so it\'s smaller.',
  },
};

export class ChatError extends Error {
  constructor(code, detail) {
    super(code);
    this.code = code;
    this.detail = detail; // solo para depurar, nunca se muestra
  }
}

export function friendlyMessage(code, lang = 'es') {
  const m = ERROR_MESSAGES[code] || ERROR_MESSAGES.NOT_A_CHAT;
  return m[lang] || m.es;
}
