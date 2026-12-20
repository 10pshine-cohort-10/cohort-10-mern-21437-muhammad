import { EditorContent, useEditor, useEditorState } from '@tiptap/react';
import type { Editor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { Icon, IconName } from './Icon';

interface Props {
  initialContent: string;
  onChange: (html: string) => void;
  label?: string;
}

const SAFE_LINK = /^(https?:\/\/|mailto:)/i;

interface ToolbarButton {
  icon: IconName;
  title: string;
  shortcut?: string;
  active: (editor: Editor) => boolean;
  run: (editor: Editor) => void;
}

// grouped so the toolbar can draw a divider between groups
const GROUPS: ToolbarButton[][] = [
  [
    { icon: 'bold', title: 'Bold', shortcut: 'Ctrl+B', active: (e) => e.isActive('bold'), run: (e) => e.chain().focus().toggleBold().run() },
    { icon: 'italic', title: 'Italic', shortcut: 'Ctrl+I', active: (e) => e.isActive('italic'), run: (e) => e.chain().focus().toggleItalic().run() },
    { icon: 'underline', title: 'Underline', shortcut: 'Ctrl+U', active: (e) => e.isActive('underline'), run: (e) => e.chain().focus().toggleUnderline().run() },
    { icon: 'strike', title: 'Strikethrough', active: (e) => e.isActive('strike'), run: (e) => e.chain().focus().toggleStrike().run() },
  ],
  [
    { icon: 'heading2', title: 'Heading', active: (e) => e.isActive('heading', { level: 2 }), run: (e) => e.chain().focus().toggleHeading({ level: 2 }).run() },
    { icon: 'heading3', title: 'Subheading', active: (e) => e.isActive('heading', { level: 3 }), run: (e) => e.chain().focus().toggleHeading({ level: 3 }).run() },
  ],
  [
    { icon: 'bulletList', title: 'Bulleted list', active: (e) => e.isActive('bulletList'), run: (e) => e.chain().focus().toggleBulletList().run() },
    { icon: 'orderedList', title: 'Numbered list', active: (e) => e.isActive('orderedList'), run: (e) => e.chain().focus().toggleOrderedList().run() },
    { icon: 'quote', title: 'Quote', active: (e) => e.isActive('blockquote'), run: (e) => e.chain().focus().toggleBlockquote().run() },
    { icon: 'code', title: 'Code', active: (e) => e.isActive('code'), run: (e) => e.chain().focus().toggleCode().run() },
    { icon: 'link', title: 'Link', active: (e) => e.isActive('link'), run: setLink },
  ],
];

const ALL_BUTTONS = GROUPS.flat();
// where each group starts in ALL_BUTTONS, to find a button's pressed state
const GROUP_OFFSETS = GROUPS.map((_, g) => GROUPS.slice(0, g).reduce((sum, group) => sum + group.length, 0));

function setLink(editor: Editor) {
  const previous = (editor.getAttributes('link').href as string | undefined) ?? '';
  const url = window.prompt('Link address (leave empty to remove)', previous);
  if (url === null) return;

  const trimmed = url.trim();
  if (trimmed === '') {
    editor.chain().focus().extendMarkRange('link').unsetLink().run();
  } else if (SAFE_LINK.test(trimmed)) {
    editor.chain().focus().extendMarkRange('link').setLink({ href: trimmed }).run();
  } else {
    window.alert('Links must start with http://, https:// or mailto:');
  }
}

export function RichTextEditor({ initialContent, onChange, label = 'Note body' }: Props) {
  const editor = useEditor({
    extensions: [StarterKit.configure({ link: { openOnClick: false, autolink: true } })],
    content: initialContent,
    editorProps: { attributes: { class: 'editor-surface', 'aria-label': label, role: 'textbox', 'aria-multiline': 'true' } },
    onUpdate: ({ editor: current }) => onChange(current.getHTML()),
  });

  // re-render the toolbar when the selection moves so the pressed states stay right
  const state = useEditorState({
    editor,
    selector: ({ editor: current }) => ({
      pressed: current ? ALL_BUTTONS.map((b) => b.active(current)) : [],
      canUndo: current?.can().undo() ?? false,
      canRedo: current?.can().redo() ?? false,
    }),
  });

  if (!editor) return null;

  return (
    <div className="editor">
      <div className="editor-toolbar" role="toolbar" aria-label="Formatting">
        {GROUPS.map((group, g) => (
          <div className="tool-group" key={g}>
            {group.map((button, i) => {
              const index = GROUP_OFFSETS[g] + i;
              const title = button.shortcut ? `${button.title} (${button.shortcut})` : button.title;
              return (
                <button
                  key={button.title}
                  type="button"
                  className="tool"
                  title={title}
                  aria-label={button.title}
                  aria-pressed={state?.pressed[index] ?? false}
                  onClick={() => button.run(editor)}
                >
                  <Icon name={button.icon} size={17} />
                </button>
              );
            })}
          </div>
        ))}
        <div className="tool-group tool-end">
          <button type="button" className="tool" title="Undo (Ctrl+Z)" aria-label="Undo" disabled={!state?.canUndo} onClick={() => editor.chain().focus().undo().run()}>
            <Icon name="undo" size={17} />
          </button>
          <button type="button" className="tool" title="Redo (Ctrl+Shift+Z)" aria-label="Redo" disabled={!state?.canRedo} onClick={() => editor.chain().focus().redo().run()}>
            <Icon name="redo" size={17} />
          </button>
        </div>
      </div>
      <EditorContent editor={editor} />
    </div>
  );
}
