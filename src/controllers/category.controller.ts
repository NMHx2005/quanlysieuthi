import type { Request, Response } from 'express';

import * as categoryService from '../services/category.service';
import { asyncHandler } from '../utils/asyncHandler';
import { sendSuccess } from '../utils/response';

function parseParentIdQuery(
  raw: unknown
): string | null | undefined {
  if (raw === undefined || raw === '') {
    return undefined;
  }
  if (raw === 'null') {
    return null;
  }
  return raw as string;
}

export const createCategory = asyncHandler(async (req: Request, res: Response) => {
  const category = await categoryService.createCategory(req.body);
  sendSuccess(res, 201, { category }, 'Category created');
});

export const getCategory = asyncHandler(async (req: Request, res: Response) => {
  const category = await categoryService.getCategoryById(
    req.params.categoryId as string
  );
  sendSuccess(res, 200, { category });
});

export const updateCategory = asyncHandler(async (req: Request, res: Response) => {
  const category = await categoryService.updateCategory(
    req.params.categoryId as string,
    req.body
  );
  sendSuccess(res, 200, { category }, 'Category updated');
});

export const deleteCategory = asyncHandler(async (req: Request, res: Response) => {
  await categoryService.deleteCategory(req.params.categoryId as string);
  sendSuccess(res, 200, undefined, 'Category deleted');
});

export const listCategories = asyncHandler(async (req: Request, res: Response) => {
  const q = req.query as Record<string, unknown>;
  const result = await categoryService.listCategories({
    page: q.page as number,
    limit: q.limit as number,
    q: q.q as string | undefined,
    isActive:
      q.isActive === undefined ? undefined : Boolean(q.isActive),
    parentId: parseParentIdQuery(q.parentId),
  });
  sendSuccess(res, 200, result);
});

export const getCategoryTree = asyncHandler(async (_req: Request, res: Response) => {
  const result = await categoryService.getCategoryTree();
  sendSuccess(res, 200, result);
});
