/**
 * site/src/keystatic/rawHtmlEditor.ts — editor visual (WYSIWYG) del cuerpo
 * HTML de posts/cursos/páginas (fase prixline-cms-rich-editor).
 *
 * Es un `contenteditable` con barra de herramientas (párrafo, Título,
 * Subtítulo, negrita, cursiva, listas, enlace, imagen, YouTube, iconos,
 * cita) que trabaja sobre el MISMO HTML que se guarda en el .md: lo que ves
 * es lo que se publica.
 * Los estilos del área editable replican la prosa de la ficha del artículo
 * (ver `.prx-editor__surface` en `cmsPalette.ts`).
 *
 * Botón "HTML" alterna a un textarea con el HTML crudo para casos avanzados.
 * El pegado se normaliza a párrafos simples (evita estilos de Word/web).
 */
import { createElement, useEffect, useRef, useState } from 'react';

import { escapeHtml, plainTextToParagraphHtml, youtubeEmbedHtml } from '../src/lib/richText.ts';

type EditorProps = {
  value: string | null;
  onChange: (value: string | null) => void;
  autoFocus?: boolean;
  forceValidation?: boolean;
};

const h = createElement;

export const EDITOR_LABELS = {
  heading: 'Título',
  subheading: 'Subtítulo',
  icons: 'Icono',
} as const;

// Iconos más usados en los artículos (✅ 182 usos en el corpus) más los
// habituales para resaltar ideas, avisos y pasos. Cualquier otro emoji se
// puede escribir o pegar directamente en el cuerpo.
export const EDITOR_ICON_CHOICES = [
  '✅',
  '❌',
  '🎯',
  '👉',
  '👍',
  '⭐',
  '🔥',
  '💡',
  '⚠️',
  '📌',
  '📝',
  '📚',
  '💼',
  '🎓',
  '💰',
  '📅',
  '🚀',
  '🧭',
  '🔎',
  '🎥',
] as const;

function toolButton(
  label: string,
  title: string,
  onClick: () => void,
  active = false,
) {
  return h(
    'button',
    {
      type: 'button',
      title,
      'aria-label': title,
      className: active ? 'is-active' : undefined,
      onMouseDown: (event: { preventDefault: () => void }) => event.preventDefault(),
      onClick,
    },
    label,
  );
}

function escapeAttribute(value: string): string {
  return escapeHtml(value);
}

export function RawHtmlEditor(props: EditorProps) {
  const editorRef = useRef<HTMLDivElement | null>(null);
  const lastHtmlRef = useRef<string>(props.value ?? '');
  const [mode, setMode] = useState<'visual' | 'source'>('visual');
  const [iconsOpen, setIconsOpen] = useState(false);

  // Carga inicial y cambios externos (modo HTML o entrada nueva).
  useEffect(() => {
    if (mode !== 'visual') return;
    const el = editorRef.current;
    if (!el) return;
    const value = props.value ?? '';
    if (el.innerHTML !== value) el.innerHTML = value;
    lastHtmlRef.current = value;
  }, [props.value, mode]);

  useEffect(() => {
    if (props.autoFocus && mode === 'visual') editorRef.current?.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const emit = () => {
    const el = editorRef.current;
    if (!el) return;
    const html = el.innerHTML;
    lastHtmlRef.current = html;
    props.onChange(html);
  };

  const exec = (command: string, value?: string) => {
    const el = editorRef.current;
    if (!el) return;
    el.focus();
    document.execCommand(command, false, value);
    emit();
  };

  const ensureSelection = () => {
    const el = editorRef.current;
    if (!el) return null;
    el.focus();
    const selection = window.getSelection();
    if (
      selection &&
      (selection.rangeCount === 0 ||
        !el.contains(selection.getRangeAt(0).commonAncestorContainer))
    ) {
      const range = document.createRange();
      range.selectNodeContents(el);
      range.collapse(false);
      selection.removeAllRanges();
      selection.addRange(range);
    }
    return el;
  };

  const insertHtml = (html: string) => {
    const el = ensureSelection();
    if (!el) return;
    document.execCommand('insertHTML', false, html);
    emit();
  };

  const insertText = (text: string) => {
    const el = ensureSelection();
    if (!el) return;
    document.execCommand('insertText', false, text);
    emit();
  };

  const captureRange = (): Range | null => {
    const el = editorRef.current;
    const selection = window.getSelection();
    if (!el || !selection || selection.rangeCount === 0) return null;
    const range = selection.getRangeAt(0);
    if (!el.contains(range.commonAncestorContainer)) return null;
    return range.cloneRange();
  };

  const restoreRange = (range: Range | null) => {
    const el = editorRef.current;
    if (!el) return;
    el.focus();
    const selection = window.getSelection();
    if (!selection) return;
    selection.removeAllRanges();
    if (range) {
      selection.addRange(range);
      return;
    }
    const fallback = document.createRange();
    fallback.selectNodeContents(el);
    fallback.collapse(false);
    selection.addRange(fallback);
  };

  const addLink = () => {
    const saved = captureRange();
    const url = window.prompt('URL del enlace (https://…, /ruta o mailto:):', 'https://');
    if (!url) {
      restoreRange(saved);
      return;
    }
    const trimmed = url.trim();
    if (!trimmed || /^javascript:/i.test(trimmed)) {
      restoreRange(saved);
      return;
    }
    restoreRange(saved);
    const selection = window.getSelection();
    if (selection && selection.isCollapsed) {
      const text = window.prompt('Texto visible del enlace:', trimmed);
      if (!text) return;
      insertHtml(`<a href="${escapeAttribute(trimmed)}">${escapeHtml(text)}</a>`);
      return;
    }
    exec('createLink', trimmed);
  };

  const addImage = () => {
    const saved = captureRange();
    const url = window.prompt('URL de la imagen (/media/uploads/… o https://…):', '');
    if (!url) {
      restoreRange(saved);
      return;
    }
    const trimmed = url.trim();
    if (!trimmed || /^javascript:/i.test(trimmed)) {
      restoreRange(saved);
      return;
    }
    const alt = window.prompt('Texto alternativo (accesibilidad):', '') ?? '';
    restoreRange(saved);
    insertHtml(
      `<img src="${escapeAttribute(trimmed)}" alt="${escapeAttribute(alt)}" loading="lazy">`,
    );
  };

  const addYoutube = () => {
    const saved = captureRange();
    const url = window.prompt('Pegá el enlace de YouTube:', '');
    if (!url) {
      restoreRange(saved);
      return;
    }
    const html = youtubeEmbedHtml(url);
    if (html === null) {
      restoreRange(saved);
      window.alert('No pude reconocer ese enlace de YouTube.');
      return;
    }
    restoreRange(saved);
    insertHtml(html);
  };

  const handlePaste = (event: {
    clipboardData: { getData: (format: string) => string } | null;
    preventDefault: () => void;
  }) => {
    const text = event.clipboardData?.getData('text/plain') ?? '';
    if (!text) return;
    event.preventDefault();
    if (!/\r?\n/.test(text)) {
      document.execCommand('insertText', false, text);
      emit();
      return;
    }
    insertHtml(plainTextToParagraphHtml(text));
  };

  const formatBlock = (tag: string) => exec('formatBlock', tag);
  const toggleMode = () => setMode((current) => (current === 'visual' ? 'source' : 'visual'));

  const iconPanel =
    iconsOpen && mode === 'visual'
      ? h(
          'div',
          {
            className: 'prx-editor__icons',
            role: 'group',
            'aria-label': 'Iconos para insertar',
          },
          EDITOR_ICON_CHOICES.map((icon) =>
            h(
              'button',
              {
                key: icon,
                type: 'button',
                title: `Insertar ${icon}`,
                'aria-label': `Insertar icono ${icon}`,
                onMouseDown: (event: { preventDefault: () => void }) =>
                  event.preventDefault(),
                onClick: () => {
                  insertText(icon);
                  setIconsOpen(false);
                },
              },
              icon,
            ),
          ),
        )
      : null;

  const toolbar = h(
    'div',
    { className: 'prx-editor__toolbar', role: 'toolbar', 'aria-label': 'Formato del contenido' },
    toolButton('Párrafo', 'Párrafo normal', () => formatBlock('<p>')),
    toolButton(EDITOR_LABELS.heading, 'Título de sección', () => formatBlock('<h2>')),
    toolButton(EDITOR_LABELS.subheading, 'Subtítulo', () => formatBlock('<h3>')),
    toolButton('B', 'Negrita', () => exec('bold')),
    toolButton('I', 'Cursiva', () => exec('italic')),
    toolButton('• Lista', 'Lista con viñetas', () => exec('insertUnorderedList')),
    toolButton('1. Lista', 'Lista numerada', () => exec('insertOrderedList')),
    toolButton('Enlace', 'Insertar enlace', addLink),
    toolButton('Imagen', 'Insertar imagen por URL', addImage),
    toolButton('YouTube', 'Insertar vídeo de YouTube', addYoutube),
    toolButton(EDITOR_LABELS.icons, 'Insertar icono', () => setIconsOpen((open) => !open), iconsOpen),
    toolButton('Cita', 'Cita', () => formatBlock('<blockquote>')),
    toolButton(mode === 'visual' ? 'HTML' : 'Visual', 'Alternar edición HTML', toggleMode),
    iconPanel,
  );

  const surface =
    mode === 'visual'
      ? h('div', {
          ref: editorRef,
          className: 'prx-editor__surface',
          contentEditable: true,
          suppressContentEditableWarning: true,
          role: 'textbox',
          'aria-multiline': 'true',
          'aria-label': 'Cuerpo del contenido',
          spellCheck: true,
          onInput: emit,
          onBlur: emit,
          onPaste: handlePaste,
        })
      : h('textarea', {
          className: 'prx-editor__source',
          value: props.value ?? '',
          spellCheck: false,
          rows: 18,
          onChange: (event: { currentTarget: { value: string } }) => {
            lastHtmlRef.current = event.currentTarget.value;
            props.onChange(event.currentTarget.value);
          },
        });

  return h(
    'div',
    { className: 'prx-editor' },
    h('label', { className: 'prx-editor__label' }, 'Cuerpo del contenido'),
    h(
      'p',
      { className: 'prx-editor__hint' },
      'Escribí como en un documento: lo que ves es lo que se publica. Para insertar un vídeo de YouTube, tocá el botón YouTube y pegá el enlace. Los iconos (✅, 🎯…) se agregan con el botón Icono.',
    ),
    toolbar,
    surface,
  );
}
