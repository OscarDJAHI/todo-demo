/**
 * Input validation helpers for the tasks API.
 */

export interface ValidationError {
  field: string;
  message: string;
}

/**
 * Validate the body of a POST /tasks request.
 * Returns an array of errors (empty = valid).
 */
export function validateCreateTask(body: unknown): ValidationError[] {
  const errors: ValidationError[] = [];
  const b = body as Record<string, unknown> | null;

  if (!b || typeof b !== "object") {
    errors.push({
      field: "body",
      message: "Request body must be a JSON object",
    });
    return errors;
  }

  // title: required, string, >= 3 characters
  if (b.title === undefined || b.title === null) {
    errors.push({ field: "title", message: "Title is required" });
  } else if (typeof b.title !== "string") {
    errors.push({ field: "title", message: "Title must be a string" });
  } else if (b.title.trim().length < 3) {
    errors.push({
      field: "title",
      message: "Title must be at least 3 characters",
    });
  }

  // description: optional, string, <= 500 characters
  if (b.description !== undefined && b.description !== null) {
    if (typeof b.description !== "string") {
      errors.push({
        field: "description",
        message: "Description must be a string",
      });
    } else if (b.description.length > 500) {
      errors.push({
        field: "description",
        message: "Description must be at most 500 characters",
      });
    }
  }

  return errors;
}

/**
 * Validate the body of a PATCH /tasks/:id request.
 * All fields are optional, but if present they must be valid.
 */
export function validateUpdateTask(body: unknown): ValidationError[] {
  const errors: ValidationError[] = [];
  const b = body as Record<string, unknown> | null;

  if (!b || typeof b !== "object") {
    errors.push({
      field: "body",
      message: "Request body must be a JSON object",
    });
    return errors;
  }

  // title: optional but if present must be string >= 3
  if (b.title !== undefined) {
    if (typeof b.title !== "string") {
      errors.push({ field: "title", message: "Title must be a string" });
    } else if (b.title.trim().length < 3) {
      errors.push({
        field: "title",
        message: "Title must be at least 3 characters",
      });
    }
  }

  // description: optional, but if present must be a string <= 500 chars (null rejected)
  if (b.description !== undefined) {
    if (b.description === null || typeof b.description !== "string") {
      errors.push({
        field: "description",
        message: "Description must be a string",
      });
    } else if (b.description.length > 500) {
      errors.push({
        field: "description",
        message: "Description must be at most 500 characters",
      });
    }
  }

  // status: optional, must be 'todo' or 'done'
  if (b.status !== undefined) {
    if (b.status !== "todo" && b.status !== "done") {
      errors.push({
        field: "status",
        message: "Status must be 'todo' or 'done'",
      });
    }
  }

  return errors;
}
