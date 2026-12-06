import { Injectable } from '@nestjs/common';
import type {
  BuscarJugador,
  InscripcionEntrada,
  InscripcionRespuesta,
  JugadorEncontrado,
} from '@padelpro/shared';
import { ErrorApi } from '../../common/error-api';
import { LimiteIntentos } from '../../common/limite-intentos';
import {
  incumplimiento,
  type Incumplimiento,
  type JugadorParaElegir,
} from '../../reglas/elegibilidad';
import { TorneosService, type TorneoParaInscribir } from '../torneos/torneos.service';
import {
  dniEnListado,
  InscripcionesRepositorio,
  yaInscripto,
  type JugadorGuardado,
  type JugadorNuevo,
} from './inscripciones.repositorio';

// Valores fijos de docs/sdd.md sección 3 (ADR-10).
const LIMITE_BUSQUEDA = { maximo: 10, ventanaMs: 15 * 60_000 };
const LIMITE_INSCRIPCION = { maximo: 10, ventanaMs: 60 * 60_000 };

const ORDINALES = ['', '1ra', '2da', '3ra', '4ta', '5ta', '6ta', '7ma', '8va'];

// RF-15: el mensaje dice qué regla falla, sin nombrar la regla.
function noCumple({ regla, jugador }: Incumplimiento, t: TorneoParaInscribir): ErrorApi {
  const valor = t.circuito.valorCategoria;
  const mensajes: Record<Incumplimiento['regla'], string> = {
    'RN-03': `Las categorías de los dos jugadores tienen que sumar ${valor} o más.`,
    'RN-05': `En este torneo una mujer puede jugar si es de ${ORDINALES[valor - 2]} o de una categoría más baja.`,
    'RN-09': `Cada jugador tiene que ser de ${ORDINALES[valor]} o de una categoría más baja.`,
    'RN-10':
      jugador === undefined
        ? 'En un torneo mixto la pareja tiene que ser de un hombre y una mujer.'
        : `En un torneo mixto no hay hándicap: cada jugador tiene que ser de ${ORDINALES[valor]} o de una categoría más baja.`,
    'RN-13': 'Un torneo femenino es solo para mujeres.',
  };
  const field = jugador === undefined ? 'jugadores' : `jugadores.${jugador}`;
  return new ErrorApi('NO_CUMPLE_REGLAS', mensajes[regla], [{ field, message: mensajes[regla] }]);
}

@Injectable()
export class InscripcionesService {
  constructor(
    private readonly repo: InscripcionesRepositorio,
    private readonly torneos: TorneosService,
    private readonly limite: LimiteIntentos,
  ) {}

  // RF-12: solo en el listado del dueño del torneo (RN-12), y nombre con la inicial del apellido.
  // El límite va primero, así probar DNI o códigos también lo gasta (ADR-10).
  async buscarJugador(
    codigo: string,
    { dni }: BuscarJugador,
    ip: string,
  ): Promise<JugadorEncontrado> {
    await this.limite.registrar('buscar-jugador', ip, LIMITE_BUSQUEDA);
    const torneo = await this.torneos.paraInscribir(codigo);
    const [jugador] = await this.repo.jugadoresPorDni(torneo.duenoId, [dni]);
    if (!jugador) {
      throw new ErrorApi('NO_ENCONTRADO', 'No encontramos ese DNI.', [
        { field: 'dni', message: 'No encontramos ese DNI. Podés anotarte como jugador nuevo.' },
      ]);
    }
    return { nombre: jugador.nombre, inicialApellido: jugador.apellido.charAt(0).toUpperCase() };
  }

  // RF-15: también para la carga manual (CU-09), con los mismos mensajes.
  controlarReglas(
    torneo: TorneoParaInscribir,
    pareja: readonly [JugadorParaElegir, JugadorParaElegir],
  ): void {
    const falla = incumplimiento(torneo.circuito, torneo.tipo, pareja);
    if (falla) throw noCumple(falla, torneo);
  }

  // CU-06: la pareja queda anotada y sin confirmar, también con el cupo completo (RF-30).
  async inscribir(
    codigo: string,
    { jugadores }: InscripcionEntrada,
    ip: string,
  ): Promise<InscripcionRespuesta> {
    await this.limite.registrar('inscribir-pareja', ip, LIMITE_INSCRIPCION);
    const torneo = await this.torneos.paraInscribir(codigo);
    const guardados = new Map(
      (
        await this.repo.jugadoresPorDni(
          torneo.duenoId,
          jugadores.map((j) => j.dni),
        )
      ).map((j) => [j.dni, j]),
    );
    // RN-12: el que ya jugó usa la categoría del listado del dueño; RN-11: el nuevo, la que declara.
    const pareja = jugadores.map((j, i): JugadorGuardado | JugadorNuevo => {
      const guardado = guardados.get(j.dni);
      if (j.tipo === 'YA_JUGUE') {
        if (guardado) return guardado;
        throw new ErrorApi('VALIDACION', 'Hay datos que faltan o no son válidos.', [
          {
            field: `jugadores.${i}.dni`,
            message: 'No encontramos ese DNI. Podés anotarte como jugador nuevo.',
          },
        ]);
      }
      if (guardado) throw dniEnListado(i);
      const { nombre, apellido, dni, sexo, categoria, telefono } = j;
      return { nombre, apellido, dni, sexo, categoria, telefono };
    });

    this.controlarReglas(torneo, [pareja[0], pareja[1]]);

    const ids = pareja.flatMap((j) => ('id' in j ? [j.id] : []));
    const inscriptos = await this.repo.inscriptos(torneo.id, ids);
    const repetido = pareja.findIndex((j) => 'id' in j && inscriptos.includes(j.id));
    if (repetido >= 0) throw yaInscripto(repetido);

    const parejaId = await this.repo.inscribir(
      torneo.id,
      torneo.duenoId,
      pareja.map((j) => ('id' in j ? { id: j.id } : j)),
    );
    return { parejaId, listaDeEspera: torneo.parejasConfirmadas >= torneo.cupoParejas };
  }
}
