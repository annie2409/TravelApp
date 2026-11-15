import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import CreateTripModal from '@/components/ui/CreateTripModal';
import { tripsApi } from '@/lib/api';

jest.mock('@/lib/api', () => ({ tripsApi: { create: jest.fn() } }));

beforeEach(() => jest.clearAllMocks());

it.each(['start', 'end'])('alerts and prevents saving invalid dates when %s is entered first', (first) => {
  render(<CreateTripModal onClose={jest.fn()} onCreate={jest.fn()} />);
  const start = screen.getByLabelText('Start Date');
  const end = screen.getByLabelText('End Date');
  const enterStart = () => fireEvent.change(start, { target: { value: '2026-12-10' } });
  const enterEnd = () => fireEvent.change(end, { target: { value: '2026-12-09' } });
  if (first === 'start') { enterStart(); enterEnd(); }
  else { enterEnd(); enterStart(); }
  expect(screen.getByRole('alert')).toHaveTextContent('End date must be after start date');
  fireEvent.change(screen.getByPlaceholderText('e.g. Paris Summer 2025'), { target: { value: 'Holiday' } });
  fireEvent.submit(screen.getByRole('button', { name: 'Create Trip' }).closest('form')!);
  expect(tripsApi.create).not.toHaveBeenCalled();
  fireEvent.change(end, { target: { value: '2026-12-10' } });
  expect(screen.getByRole('alert')).toBeInTheDocument();
  fireEvent.change(start, { target: { value: '' } });
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});

it('clears the alert after correction and saves a valid range', async () => {
  const onCreate = jest.fn();
  (tripsApi.create as jest.Mock).mockResolvedValue({ data: { id: 'trip' } });
  render(<CreateTripModal onClose={jest.fn()} onCreate={onCreate} />);
  fireEvent.change(screen.getByPlaceholderText('e.g. Paris Summer 2025'), { target: { value: 'Holiday' } });
  fireEvent.change(screen.getByLabelText('End Date'), { target: { value: '2026-12-09' } });
  fireEvent.change(screen.getByLabelText('Start Date'), { target: { value: '2026-12-10' } });
  fireEvent.change(screen.getByLabelText('End Date'), { target: { value: '2026-12-11' } });
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Create Trip' }));
  await waitFor(() => expect(onCreate).toHaveBeenCalledWith({ id: 'trip' }));
  expect(tripsApi.create).toHaveBeenCalledWith(expect.objectContaining({ startDate: '2026-12-10', endDate: '2026-12-11' }));
});
