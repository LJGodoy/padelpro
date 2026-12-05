import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useForm } from 'react-hook-form';
import { expect, it } from 'vitest';
import { Campo } from './Campo';

it('asocia la etiqueta y el error al campo', () => {
  render(<Campo etiqueta="DNI" error="El DNI tiene 7 u 8 números." />);
  const campo = screen.getByLabelText('DNI');
  expect(campo).toHaveAttribute('aria-invalid', 'true');
  expect(campo).toHaveAccessibleDescription('El DNI tiene 7 u 8 números.');
});

it('sin error no marca el campo como inválido', () => {
  render(<Campo etiqueta="DNI" />);
  expect(screen.getByLabelText('DNI')).not.toHaveAttribute('aria-invalid');
});

function Formulario() {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<{ dni: string }>();
  return (
    <form onSubmit={(e) => void handleSubmit(() => undefined)(e)}>
      <Campo
        etiqueta="DNI"
        error={errors.dni?.message}
        {...register('dni', { required: 'Falta el DNI.' })}
      />
      <button type="submit">Enviar</button>
    </form>
  );
}

it('funciona con React Hook Form y no borra lo escrito al fallar', async () => {
  render(<Formulario />);
  fireEvent.click(screen.getByRole('button', { name: 'Enviar' }));
  expect(await screen.findByText('Falta el DNI.')).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('DNI'), { target: { value: '30123456' } });
  await waitFor(() => expect(screen.queryByText('Falta el DNI.')).not.toBeInTheDocument());
  expect(screen.getByLabelText('DNI')).toHaveValue('30123456');
});
