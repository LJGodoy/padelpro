import { useState } from 'react';
import type { ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import { Boton } from '../components/Boton';
import { Campo } from '../components/Campo';
import { CanchaConPartido } from '../components/CanchaConPartido';
import { Carga } from '../components/Carga';
import { Dialogo } from '../components/Dialogo';
import { PaletaYPelota } from '../components/PaletaYPelota';
import { Pelota } from '../components/Pelota';

// Página para ver los componentes en el celular (P-01). Solo desarrollo, con datos inventados.

function Seccion({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section className="grid content-start gap-3">
      <h2 className="text-subtitulo">{titulo}</h2>
      {children}
    </section>
  );
}

const pendiente = { isPending: true, isError: false, isFetching: true, data: undefined };
const conError = { isPending: false, isError: true, isFetching: false, data: undefined };
const vaciaLista = { isPending: false, isError: false, isFetching: false, data: [] as string[] };
const conDatos = {
  isPending: false,
  isError: false,
  isFetching: false,
  data: ['Ruiz y Peralta', 'Sosa y Medina', 'Acosta y Gil'],
};
const sinReintento = () => undefined;

function FormularioDeEjemplo() {
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<{ dni: string }>();
  const enviar = () => new Promise<void>((resolver) => setTimeout(resolver, 1500));
  return (
    <form noValidate onSubmit={(e) => void handleSubmit(enviar)(e)} className="grid gap-3">
      <Campo
        etiqueta="DNI"
        inputMode="numeric"
        error={errors.dni?.message}
        {...register('dni', {
          required: 'Escribí el DNI.',
          pattern: { value: /^\d{7,8}$/, message: 'El DNI tiene 7 u 8 números.' },
        })}
      />
      <Boton type="submit" enviando={isSubmitting}>
        Inscribirse
      </Boton>
    </form>
  );
}

export function Componentes() {
  const [dialogo, setDialogo] = useState(false);
  const [borrando, setBorrando] = useState(false);
  const borrar = () => {
    setBorrando(true);
    setTimeout(() => {
      setBorrando(false);
      setDialogo(false);
    }, 1200);
  };
  return (
    <main>
      <header className="bg-negro px-5 pt-5 pb-4 text-blanco">
        <h1 className="text-titulo font-stretch-[112%]">Componentes</h1>
        <p className="mt-2">Datos inventados, solo para mirar.</p>
      </header>
      <div className="mx-auto grid max-w-5xl gap-8 p-5 md:grid-cols-2">
        <Seccion titulo="Botones">
          <Boton>Inscribirse</Boton>
          <Boton variante="secundario">Buscar</Boton>
          <Boton variante="navegacion">Ver la llave</Boton>
          <Boton variante="peligro">Borrar torneo</Boton>
          <Boton disabled>Desactivado</Boton>
          <Boton enviando>Guardar</Boton>
        </Seccion>

        <Seccion titulo="Campos">
          <Campo etiqueta="Nombre" defaultValue="Martín" />
          <Campo etiqueta="DNI" defaultValue="30123" error="El DNI tiene 7 u 8 números." />
          <p className="text-aclaracion text-secundario">
            Probá este: dejalo vacío o con letras y tocá Inscribirse.
          </p>
          <FormularioDeEjemplo />
        </Seccion>

        <Seccion titulo="Diálogo de confirmación">
          <Boton variante="peligro" onClick={() => setDialogo(true)}>
            Borrar torneo
          </Boton>
          <Dialogo
            abierto={dialogo}
            titulo="¿Borrar el torneo Apertura 7ma?"
            textoConfirmar="Borrar torneo"
            enviando={borrando}
            onConfirmar={borrar}
            onCancelar={() => setDialogo(false)}
          >
            <p>
              Se pierden las 11 parejas inscriptas y todos los resultados. No se puede deshacer.
            </p>
          </Dialogo>
        </Seccion>

        <Seccion titulo="Estados de carga: cargando">
          <Carga consulta={{ ...pendiente, refetch: sinReintento }} vacio="">
            {() => null}
          </Carga>
        </Seccion>
        <Seccion titulo="Estados de carga: vacío">
          <Carga
            consulta={{ ...vaciaLista, refetch: sinReintento }}
            vacio="Todavía no hay parejas."
          >
            {() => null}
          </Carga>
        </Seccion>
        <Seccion titulo="Estados de carga: con error">
          <Carga consulta={{ ...conError, refetch: sinReintento }} vacio="">
            {() => null}
          </Carga>
        </Seccion>
        <Seccion titulo="Estados de carga: con datos">
          <Carga consulta={{ ...conDatos, refetch: sinReintento }} vacio="">
            {(parejas) => (
              <ul>
                {parejas.map((pareja) => (
                  <li key={pareja} className="border-t border-linea py-2.5">
                    {pareja}
                  </li>
                ))}
              </ul>
            )}
          </Carga>
        </Seccion>

        <Seccion titulo="Partido jugado">
          <CanchaConPartido
            grande
            parejaA="Ruiz Peralta"
            parejaB="Sosa Medina"
            resultado={{ ganador: 'a', puntosA: [6, 4, 7], puntosB: [3, 6, 5] }}
          />
          <CanchaConPartido
            parejaA="Acosta y Gil"
            parejaB="Rey y Páez"
            resultado={{ ganador: 'b', puntosA: [4, 6, 3], puntosB: [6, 2, 6] }}
          />
        </Seccion>
        <Seccion titulo="Partido sin jugar">
          <CanchaConPartido
            parejaA="Paz y Soto"
            parejaB="Ibarra y Cruz"
            programa={{ dia: 'Sáb', hora: '18:00', cancha: 'Cancha 2' }}
          />
          <CanchaConPartido
            parejaA="Ferro y Gómez"
            parejaB="Vega y Ríos"
            programa={{ dia: 'Sáb', hora: '19:30', cancha: 'Cancha 1', complejo: 'Los Aromos' }}
          />
        </Seccion>

        <Seccion titulo="Dibujos">
          <PaletaYPelota />
          <div className="flex items-center gap-4 bg-verde-oscuro p-4 text-verde-oscuro">
            <Pelota tamano={18} titulo="Ganadora" />
            <Pelota tamano={64} />
          </div>
        </Seccion>
      </div>
    </main>
  );
}
