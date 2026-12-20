import type { Request, Response } from 'express';
import type NoteService from '../services/note.service';
import type { ExportQuery, ImportBody, ImportFileQuery, ListQuery, NoteBody } from '../validation/schemas';
import AppError from '../utils/AppError';

function currentUserId(req: Request): number {
  if (!req.user) throw AppError.unauthorized();
  return req.user.id;
}

function noteId(req: Request): number {
  return (req.params as unknown as { id: number }).id;
}

export function createNoteController(noteService: NoteService) {
  return {
    async list(req: Request, res: Response): Promise<void> {
      const notes = await noteService.list(currentUserId(req), req.query as unknown as ListQuery);
      res.status(200).json(notes);
    },

    async get(req: Request, res: Response): Promise<void> {
      res.status(200).json(await noteService.get(currentUserId(req), noteId(req)));
    },

    async create(req: Request, res: Response): Promise<void> {
      const note = await noteService.create(currentUserId(req), req.body as NoteBody);
      res.status(201).json(note);
    },

    async update(req: Request, res: Response): Promise<void> {
      const note = await noteService.update(currentUserId(req), noteId(req), req.body as NoteBody);
      res.status(200).json(note);
    },

    async remove(req: Request, res: Response): Promise<void> {
      await noteService.remove(currentUserId(req), noteId(req));
      res.status(204).end();
    },

    async tags(req: Request, res: Response): Promise<void> {
      res.status(200).json(await noteService.tags(currentUserId(req)));
    },

    async export(req: Request, res: Response): Promise<void> {
      const { format, ids } = req.query as unknown as ExportQuery;
      const file = await noteService.exportFile(currentUserId(req), format, ids);
      res.setHeader('Content-Type', file.contentType);
      res.setHeader('Content-Disposition', `attachment; filename="${file.filename}"`);
      res.status(200).send(file.body);
    },

    async importFile(req: Request, res: Response): Promise<void> {
      const { format, name } = req.query as unknown as ImportFileQuery;
      // express.raw leaves {} when nothing was sent
      const file = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
      const imported = await noteService.importFromFile(currentUserId(req), format, file, name);
      res.status(201).json({ imported });
    },

    async import(req: Request, res: Response): Promise<void> {
      const imported = await noteService.import(currentUserId(req), (req.body as ImportBody).notes);
      res.status(201).json({ imported });
    },
  };
}
