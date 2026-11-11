import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { CloudUpload } from 'lucide-react';
import { useUpload } from '../../hooks/useUpload';

/**
 * Wraps the file area: owns the hidden <input type=file multiple> and the drag-and-drop
 * target. Parent opens the picker via ref.open().
 */
const FileUpload = forwardRef(function FileUpload({ destination, disabled, children }, ref) {
  const { addFiles } = useUpload();
  const input = useRef(null);
  const [dragging, setDragging] = useState(false);
  const depth = useRef(0);

  useImperativeHandle(ref, () => ({ open: () => !disabled && input.current?.click() }), [disabled]);

  useEffect(() => { if (disabled) setDragging(false); }, [disabled]);

  const hasFiles = (e) => Array.from(e.dataTransfer?.types || []).includes('Files');

  return (
    <div
      className="relative min-h-[60vh]"
      onDragEnter={(e) => { if (disabled || !hasFiles(e)) return; e.preventDefault(); depth.current++; setDragging(true); }}
      onDragOver={(e) => { if (!disabled && hasFiles(e)) e.preventDefault(); }}
      onDragLeave={() => { depth.current = Math.max(0, depth.current - 1); if (!depth.current) setDragging(false); }}
      onDrop={(e) => {
        if (disabled || !hasFiles(e)) return;
        e.preventDefault();
        depth.current = 0;
        setDragging(false);
        // Only plain files; dropped folders show up as zero-size entries without a type.
        const files = Array.from(e.dataTransfer.files).filter((f) => f.size > 0 || f.type);
        addFiles(files, destination);
      }}
    >
      <input
        ref={input}
        type="file"
        multiple
        hidden
        onChange={(e) => { addFiles(e.target.files, destination); e.target.value = ''; }}
      />
      {children}
      {dragging && (
        <div className="pointer-events-none absolute inset-0 z-10 flex items-start justify-center rounded-md border-2 border-brand bg-brand/[.06] pt-24">
          <div className="flex items-center gap-2.5 rounded-md bg-brand px-4 py-2.5 text-[14px] font-medium text-white shadow">
            <CloudUpload size={18} /> Drop to upload to this folder
          </div>
        </div>
      )}
    </div>
  );
});

export default FileUpload;
