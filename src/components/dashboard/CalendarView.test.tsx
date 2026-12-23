import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { confirmBooking, toggleDayOff } from "@/app/dashboard/calendar/actions";
import { parseHours } from "@/lib/calendar/availability";
import { CalendarView } from "./CalendarView";

vi.mock("@/app/dashboard/calendar/actions", () => ({
  saveAvailability: vi.fn(),
  toggleDayOff: vi.fn(),
  confirmBooking: vi.fn(),
  cancelBooking: vi.fn(),
}));

const toggleMock = vi.mocked(toggleDayOff);
const confirmMock = vi.mocked(confirmBooking);

const initial = {
  timezone: "Africa/Casablanca",
  slotMinutes: 30,
  hours: parseHours({ "3": { start: "09:00", end: "17:00" } }),
  daysOff: ["2026-12-25"],
};

const bookings = [
  {
    id: "b1",
    name: "Sara",
    email: "sara@example.com",
    starts_at: "2026-12-23T09:00:00Z",
    status: "pending" as const,
  },
];

beforeEach(() => {
  toggleMock.mockResolvedValue({ ok: true, off: true });
  confirmMock.mockResolvedValue({ ok: true });
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("CalendarView", () => {
  it("shows the month with working days and days off marked", () => {
    render(<CalendarView initial={initial} today="2026-12-23" />);
    expect(screen.getByRole("heading", { name: "December 2026" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "December 23, 2026, working day" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "December 25, 2026, day off" })).toBeTruthy();
  });

  it("turns a working day off when clicked", async () => {
    render(<CalendarView initial={initial} today="2026-12-23" />);
    fireEvent.click(screen.getByRole("button", { name: /December 23, 2026/ }));
    await waitFor(() => expect(toggleMock).toHaveBeenCalledWith("2026-12-23"));
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "December 23, 2026, day off" })).toBeTruthy(),
    );
  });

  it("moves between months", () => {
    render(<CalendarView initial={initial} today="2026-12-23" />);
    fireEvent.click(screen.getByRole("button", { name: "Next month" }));
    expect(screen.getByRole("heading", { name: "January 2027" })).toBeTruthy();
  });

  it("shows the hours editor for every weekday", () => {
    render(<CalendarView initial={initial} today="2026-12-23" />);
    expect(screen.getByRole("heading", { name: "Working hours" })).toBeTruthy();
    expect(screen.getByLabelText("Wednesday from")).toBeTruthy();
  });

  it("marks booked days, lists the booking and confirms it", async () => {
    render(<CalendarView initial={initial} today="2026-12-23" bookings={bookings} />);
    expect(screen.getByRole("button", { name: "December 23, 2026, working day, 1 booking" })).toBeTruthy();
    expect(screen.getByText("Sara")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Confirm booking from Sara" }));
    await waitFor(() => expect(confirmMock).toHaveBeenCalledWith("b1"));
  });
});
