import { useCallback, useState } from 'react';
import { ApiError } from '../api/client';
import { ExportFormat, notesApi } from '../api/notes';
import { useToast } from '../context/toastContext';
import { readFileText, saveBlob } from '../utils/download';
import { errorMessage } from '../utils/errors';
import { importKindFor, MAX_IMPORT_BYTES, notesFromJson } from '../utils/transfer';

/** Export and import with toast feedback, shared by the dashboard and the editor. */
export function useNoteTransfer() {
  const toast = useToast();
  const [busy, setBusy] = useState(false);

  const exportNotes = useCallback(
    async (format: ExportFormat, ids?: number[]) => {
      setBusy(true);
      try {
        const { blob, filename } = await notesApi.exportAs(format, ids);
        saveBlob(blob, filename);
        toast.success(`Downloaded ${filename}`);
      } catch (err) {
        toast.error(errorMessage(err, 'Could not export your notes.'));
      } finally {
        setBusy(false);
      }
    },
    [toast],
  );

  /** Resolves to the number of imported notes, or 0 when nothing was imported. */
  const importFile = useCallback(
    async (file: File): Promise<number> => {
      const kind = importKindFor(file.name);
      if (!kind) {
        toast.error('Choose a .json, .csv, .doc, .docx or .html file.');
        return 0;
      }
      if (file.size > MAX_IMPORT_BYTES) {
        toast.error('That file is larger than 5 MB.');
        return 0;
      }

      setBusy(true);
      try {
        const result =
          kind.kind === 'json'
            ? await notesApi.importNotes(notesFromJson(await readFileText(file)))
            : await notesApi.importFile(kind.format, file);
        toast.success(`Imported ${result.imported} ${result.imported === 1 ? 'note' : 'notes'} from ${file.name}`);
        return result.imported;
      } catch (err) {
        // "Please fix the highlighted fields" means nothing for a file, the first detail says what's wrong
        const detail = err instanceof ApiError ? err.details?.[0]?.message : undefined;
        toast.error(err instanceof SyntaxError ? 'That file is not valid JSON.' : (detail ?? errorMessage(err, 'Could not import that file.')));
        return 0;
      } finally {
        setBusy(false);
      }
    },
    [toast],
  );

  return { exportNotes, importFile, busy };
}
