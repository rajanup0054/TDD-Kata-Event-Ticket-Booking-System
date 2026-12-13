import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SuccessNotice } from "./Feedback";

describe("SuccessNotice", () => {
  it("announces its message as a status and can be dismissed", async () => {
    const onDismiss = vi.fn();
    render(<SuccessNotice message="Booked 2 tickets for Summer Gig." onDismiss={onDismiss} />);

    expect(screen.getByRole("status")).toHaveTextContent("Booked 2 tickets for Summer Gig.");
    await userEvent.click(screen.getByRole("button", { name: "Dismiss" }));

    expect(onDismiss).toHaveBeenCalledTimes(1);
  });
});