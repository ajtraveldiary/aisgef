import { useState } from 'react';
import { useEditor, useEditorState, EditorContent, type Editor } from '@tiptap/react';
import { Extension } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';

/** Keeps class="placeholder" on paragraphs so the dashed "still to write" boxes survive editing. */
const ParagraphClass = Extension.create({
  name: 'paragraphClass',
  addGlobalAttributes() {
    return [
      {
        types: ['paragraph'],
        attributes: {
          class: {
            default: null,
            parseHTML: (el) => (el.classList.contains('placeholder') ? 'placeholder' : null),
            renderHTML: (attrs) => (attrs.class ? { class: attrs.class } : {}),
          },
        },
      },
    ];
  },
});

type Props = {
  /** Form field name, e.g. "body_en". */
  name: string;
  initialHtml: string;
  lang: 'en' | 'hi';
  /** id of the visible label, for screen readers. */
  labelledBy: string;
};

export default function RichTextEditor({ name, initialHtml, lang, labelledBy }: Props) {
  const [html, setHtml] = useState(initialHtml);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
        code: false,
        codeBlock: false,
        link: { openOnClick: false, autolink: true, defaultProtocol: 'https' },
      }),
      ParagraphClass,
    ],
    content: initialHtml,
    immediatelyRender: false,
    editorProps: {
      attributes: {
        class: 'prose-page min-h-[16rem] px-4 py-4 focus:outline-none',
        lang,
        'aria-labelledby': labelledBy,
        'aria-multiline': 'true',
        role: 'textbox',
      },
    },
    onUpdate: ({ editor }) => {
      setHtml(editor.isEmpty ? '' : editor.getHTML());
      window.dispatchEvent(new CustomEvent('admin-form-dirty'));
    },
  });

  return (
    <div className="rounded border border-[#BDB8B8] bg-white focus-within:border-black">
      {editor && <Toolbar editor={editor} />}
      <EditorContent editor={editor} />
      <input type="hidden" name={name} value={html} />
    </div>
  );
}

function Toolbar({ editor }: { editor: Editor }) {
  const state = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      h2: e.isActive('heading', { level: 2 }),
      h3: e.isActive('heading', { level: 3 }),
      bold: e.isActive('bold'),
      italic: e.isActive('italic'),
      bullet: e.isActive('bulletList'),
      ordered: e.isActive('orderedList'),
      quote: e.isActive('blockquote'),
      link: e.isActive('link'),
      canUndo: e.can().undo(),
      canRedo: e.can().redo(),
    }),
  });

  const setLink = () => {
    const current = editor.getAttributes('link').href as string | undefined;
    const url = window.prompt('Link address (leave empty to remove the link)', current ?? 'https://');
    if (url === null) return;
    if (url.trim() === '' || url.trim() === 'https://') {
      editor.chain().focus().extendMarkRange('link').unsetLink().run();
      return;
    }
    editor.chain().focus().extendMarkRange('link').setLink({ href: url.trim() }).run();
  };

  const buttons: { label: string; text: string; active?: boolean; disabled?: boolean; run: () => void }[] = [
    { label: 'Heading', text: 'H2', active: state.h2, run: () => editor.chain().focus().toggleHeading({ level: 2 }).run() },
    { label: 'Subheading', text: 'H3', active: state.h3, run: () => editor.chain().focus().toggleHeading({ level: 3 }).run() },
    { label: 'Bold', text: 'B', active: state.bold, run: () => editor.chain().focus().toggleBold().run() },
    { label: 'Italic', text: 'I', active: state.italic, run: () => editor.chain().focus().toggleItalic().run() },
    { label: 'Bulleted list', text: '• List', active: state.bullet, run: () => editor.chain().focus().toggleBulletList().run() },
    { label: 'Numbered list', text: '1. List', active: state.ordered, run: () => editor.chain().focus().toggleOrderedList().run() },
    { label: 'Quote', text: '“ Quote', active: state.quote, run: () => editor.chain().focus().toggleBlockquote().run() },
    { label: 'Link', text: 'Link', active: state.link, run: setLink },
    { label: 'Undo', text: 'Undo', disabled: !state.canUndo, run: () => editor.chain().focus().undo().run() },
    { label: 'Redo', text: 'Redo', disabled: !state.canRedo, run: () => editor.chain().focus().redo().run() },
  ];

  return (
    <div role="toolbar" aria-label="Text formatting" className="flex flex-wrap gap-1 border-b border-[#DDD8D8] bg-[#FAF9F9] p-1.5">
      {buttons.map((b) => (
        <button
          key={b.label}
          type="button"
          title={b.label}
          aria-label={b.label}
          aria-pressed={b.active === undefined ? undefined : b.active}
          disabled={b.disabled}
          onMouseDown={(e) => e.preventDefault()}
          onClick={b.run}
          className="min-w-9 rounded px-2.5 py-1 text-[0.92rem] font-semibold hover:bg-[#EEE9E9] disabled:opacity-40 aria-pressed:bg-red aria-pressed:text-white"
        >
          {b.text}
        </button>
      ))}
    </div>
  );
}
