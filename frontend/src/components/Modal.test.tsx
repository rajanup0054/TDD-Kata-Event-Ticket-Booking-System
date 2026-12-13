import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { Modal } from "./Modal";

function Harness() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Open
      </button>
      {open && (
        <Modal title="Book tickets" onClose={() => setOpen(false)}>
          <button type="button">One</button>
          <button type="button">Two</button>
        </Modal>
      )}
    </>
  );
}

async function openModal() {
  const user = userEvent.setup();
  render(<Harness />);
  await user.click(screen.getByRole("button", { name: "Open" }));
  return { user, dialog: await screen.findByRole("dialog", { name: "Book tickets" }) };
}

describe("Modal", () => {
  it("is a modal dialog named by its title", async () => {
    const { dialog } = await openModal();

    expect(dialog).toHaveAttribute("aria-modal", "true");
  });

  it("closes on Escape and gives focus back to what opened it", async () => {
    const { user } = await openModal();

    await user.keyboard("{Escape}");

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Open" })).toHaveFocus();
  });

  it("closes when the backdrop is pressed, but not when the panel is", async () => {
    const { user, dialog } = await openModal();

    await user.click(dialog);
    expect(screen.getByRole("dialog")).toBeInTheDocument();

    await user.click(dialog.parentElement as HTMLElement);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("moves focus into the dialog", async () => {
    const { dialog } = await openModal();

    expect(dialog).toContainElement(document.activeElement as HTMLElement);
  });

  it("keeps Tab inside the dialog", async () => {
    const { user } = await openModal();

    await user.tab();
    expect(screen.getByRole("button", { name: "One" })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole("button", { name: "Two" })).toHaveFocus();
    await user.tab();

    expect(screen.getByRole("button", { name: "One" })).toHaveFocus();
  });

  it("stops the page behind from scrolling while open", async () => {
    const { user } = await openModal();
    expect(document.body.style.overflow).toBe("hidden");

    await user.keyboard("{Escape}");

    expect(document.body.style.overflow).toBe("");
  });
});