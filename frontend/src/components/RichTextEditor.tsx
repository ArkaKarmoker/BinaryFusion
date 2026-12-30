"use client";

import { useEffect } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Placeholder from "@tiptap/extension-placeholder";
import { Bold, Italic, List, ListOrdered, Undo2, Redo2 } from "lucide-react";
import { AppTooltip } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

interface RichTextEditorProps {
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
  className?: string;
}

export function RichTextEditor({
  value,
  onChange,
  placeholder = "Write your message...",
  className,
}: RichTextEditorProps) {
  const editor = useEditor({
    extensions: [StarterKit, Placeholder.configure({ placeholder })],
    content: value,
    immediatelyRender: false,
    onUpdate: ({ editor: ed }) => {
      onChange(ed.getHTML());
    },
  });

  useEffect(() => {
    if (editor && value !== editor.getHTML()) {
      editor.commands.setContent(value || "", false);
    }
  }, [value, editor]);

  if (!editor) {
    return <div className="bf-skeleton h-36 rounded-xl border border-border bg-surface-elevated/40" />;
  }

  const btn = (active: boolean) =>
    cn(
      "inline-flex h-7 w-7 items-center justify-center rounded-md text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/20 cursor-pointer",
      active
        ? "bg-foreground text-background"
        : "text-muted-foreground hover:bg-surface-elevated hover:text-foreground"
    );

  return (
    <div
      className={cn(
        "rounded-xl border border-border bg-background overflow-hidden focus-within:ring-2 focus-within:ring-foreground/20 focus-within:border-foreground/35 transition-colors",
        className
      )}
    >
      <div className="flex items-center gap-1 border-b border-border bg-surface-elevated/40 px-2 py-1.5">
        <AppTooltip content="Bold">
          <button
            type="button"
            onClick={() => editor.chain().focus().toggleBold().run()}
            className={btn(editor.isActive("bold"))}
            aria-label="Bold"
          >
            <Bold className="h-3.5 w-3.5" />
          </button>
        </AppTooltip>
        <AppTooltip content="Italic">
          <button
            type="button"
            onClick={() => editor.chain().focus().toggleItalic().run()}
            className={btn(editor.isActive("italic"))}
            aria-label="Italic"
          >
            <Italic className="h-3.5 w-3.5" />
          </button>
        </AppTooltip>
        <AppTooltip content="Bullet list">
          <button
            type="button"
            onClick={() => editor.chain().focus().toggleBulletList().run()}
            className={btn(editor.isActive("bulletList"))}
            aria-label="Bullet list"
          >
            <List className="h-3.5 w-3.5" />
          </button>
        </AppTooltip>
        <AppTooltip content="Numbered list">
          <button
            type="button"
            onClick={() => editor.chain().focus().toggleOrderedList().run()}
            className={btn(editor.isActive("orderedList"))}
            aria-label="Numbered list"
          >
            <ListOrdered className="h-3.5 w-3.5" />
          </button>
        </AppTooltip>
        <div className="mx-1 h-4 w-px bg-border" />
        <AppTooltip content="Undo">
          <button
            type="button"
            onClick={() => editor.chain().focus().undo().run()}
            className={btn(false)}
            aria-label="Undo"
          >
            <Undo2 className="h-3.5 w-3.5" />
          </button>
        </AppTooltip>
        <AppTooltip content="Redo">
          <button
            type="button"
            onClick={() => editor.chain().focus().redo().run()}
            className={btn(false)}
            aria-label="Redo"
          >
            <Redo2 className="h-3.5 w-3.5" />
          </button>
        </AppTooltip>
      </div>
      <div className="px-3.5 py-2.5 text-sm text-foreground bf-prose">
        <EditorContent editor={editor} />
      </div>
    </div>
  );
}
