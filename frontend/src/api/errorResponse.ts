import { ApiError } from "./apiError";

export const GENERIC_MESSAGE = "Something went wrong. Please try again.";
export const NETWORK_MESSAGE = "Could not reach the server. Check your connection and try again.";

interface ErrorBody {
  code: string;
  message: string;
}

function parseErrorBody(text: string): ErrorBody | null {
  try {
    const parsed: unknown = JSON.parse(text);
    if (typeof parsed !== "object" || parsed === null || !("error" in parsed)) {
      return null;
    }
    const { error } = parsed;
    if (typeof error !== "object" || error === null) {
      return null;
    }
    const { code, message } = error as Record<string, unknown>;
    return typeof code === "string" && typeof message === "string" ? { code, message } : null;
  } catch {
    return null;
  }
}

// "ticketPrice" becomes "Ticket price".
function humanizeField(field: string): string {
  const words = field.replace(/([a-z0-9])([A-Z])/g, "$1 $2").toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

function asSentence(text: string): string {
  return `${text.replace(/\.+$/, "")}.`;
}

// The backend sends "field: problem; field: problem" for VALIDATION_ERROR.
function formatValidationMessage(message: string): string {
  return message
    .split("; ")
    .map((part) => {
      const separator = part.indexOf(": ");
      if (separator === -1) {
        return asSentence(part);
      }
      const field = humanizeField(part.slice(0, separator));
      return asSentence(`${field}: ${part.slice(separator + 2)}`);
    })
    .join(" ");
}

export function networkError(): ApiError {
  return new ApiError(NETWORK_MESSAGE, 0, "NETWORK_ERROR");
}

export async function errorFromResponse(response: Response): Promise<ApiError> {
  const text = await response.text().catch(() => "");
  const body = parseErrorBody(text);
  if (!body) {
    return new ApiError(GENERIC_MESSAGE, response.status, "UNKNOWN_ERROR");
  }
  const message = body.code === "VALIDATION_ERROR" ? formatValidationMessage(body.message) : body.message;
  return new ApiError(message, response.status, body.code);
}