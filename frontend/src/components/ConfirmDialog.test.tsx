import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ApiError } from "../api/apiError";
import { GENERIC_MESSAGE } from "../api/errorResponse";
import { ConfirmDialog } from "./ConfirmDialog";

function setup(onConfirm: () => Promise<void>) {
  const onClose = vi.fn();
  const user = userEvent.setup();
  render(
    <ConfirmDialog
      title="Delete it?"
      confirmLabel="Yes, delete"
      cancelLabel="Keep it"
      busyLabel="Deleting…"
      onConfirm={onConfirm}
      onClose={onClose}
    >
      <p>This cannot be undone.</p>
    </ConfirmDialog>,
  );
  return { user, onClose };
}

describe("ConfirmDialog", () => {
  it("is a dialog named by its title, with its body and both buttons", () => {
    setup(() => Promise.resolve());

    expect(screen.getByRole("dialog", { name: "Delete it?" })).toHaveTextContent("This cannot be undone.");
    expect(screen.getByRole("button", { name: "Yes, delete" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Keep it" })).toHaveFocus();
  });

  it("runs onConfirm when confirmed, without closing by itself", async () => {
    const onConfirm = vi.fn().mockResolvedValue(undefined);
    const { user, onClose } = setup(onConfirm);

    await user.click(screen.getByRole("button", { name: "Yes, delete" }));

    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();
  });

  it("closes through the cancel button without confirming", async () => {
    const onConfirm = vi.fn();
    const { user, onClose } = setup(onConfirm);

    await user.click(screen.getByRole("button", { name: "Keep it" }));

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it("shows the busy label, disables both buttons and ignores Escape while confirming", async () => {
    let finish!: () => void;
    const { user, onClose } = setup(() => new Promise<void>((resolve) => (finish = resolve)));

    await user.click(screen.getByRole("button", { name: "Yes, delete" }));

    expect(screen.getByRole("button", { name: "Deleting…" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Keep it" })).toBeDisabled();
    await user.keyboard("{Escape}");
    expect(onClose).not.toHaveBeenCalled();
    finish();
  });

  it("shows an ApiError's message inside the dialog and stays usable", async () => {
    const { user } = setup(() => Promise.reject(new ApiError("Too late.", 409, "CONFLICT")));

    await user.click(screen.getByRole("button", { name: "Yes, delete" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Too late.");
    expect(screen.getByRole("button", { name: "Yes, delete" })).toBeEnabled();
  });

  it("hides an unexpected error behind the generic message", async () => {
    const { user } = setup(() => Promise.reject(new Error("connect ECONNREFUSED")));

    await user.click(screen.getByRole("button", { name: "Yes, delete" }));

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(GENERIC_MESSAGE);
    expect(alert).not.toHaveTextContent("ECONNREFUSED");
  });
});