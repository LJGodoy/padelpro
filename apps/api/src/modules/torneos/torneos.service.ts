import { randomBytes } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import {
  aIsoArgentina,
  BANNER_ANCHO_MAXIMO,
  type AbrirInscripcion,
  type Aviso,
  type Circuito,
  type EstadoTorneo,
  type Torneo,
  type TorneoEdicion,
  type TorneoEntrada,
  type TorneoFiltro,
  type TorneoPublico,
} from '@padelpro/shared';
import { ErrorApi } from '../../common/error-api';
import { turnosYPartidos } from '../../reglas/turnos';
import { CircuitosService } from '../circuitos/circuitos.service';
import { ComplejosService } from '../complejos/complejos.service';
import { anchoJpeg } from './banner';
import {
  antesDeEmpezar,
  controlarAntesDeEmpezar,
  controlarEdicion,
  estadoEfectivo,
  transicionar,
  transiciones,
} from './estados';
import {
  TorneosRepositorio,
  type CambiosTorneo,
  type TorneoFila,
  type TorneoPublicoFila,
} from './torneos.repositorio';

// Lo que necesita la inscripción pública (P-06) para aplicar las reglas.
export interface TorneoParaInscribir {
  id: string;
  duenoId: string;
  tipo: Torneo['tipo'];
  circuito: Pick<TorneoPublico['circuito'], 'tipoCategoria' | 'valorCategoria'>;
  cupoParejas: number;
  parejasConfirmadas: number;
}

const noEncontrado = (que = 'ese torneo'): ErrorApi =>
  new ErrorApi('NO_ENCONTRADO', `No encontramos ${que}.`);

const invalido = (field: string, message: string): ErrorApi =>
  new ErrorApi('VALIDACION', 'Hay datos que faltan o no son válidos.', [{ field, message }]);

// 15 bytes al azar = 120 bits, 20 caracteres (columna de 20): no se puede adivinar ni recorrer.
// La columna es UNIQUE; un choque es tan improbable que no se reintenta.
export const codigoPublicoNuevo = (): string => randomBytes(15).toString('base64url');

const fechaFutura = (fecha: Date, ahora: Date): Date => {
  if (fecha <= ahora) {
    throw invalido('inscripcionCierraEn', 'La fecha de cierre tiene que ser posterior a ahora.');
  }
  return fecha;
};

const aFranjas = (jornadas: { inicio: string; fin: string }[]): { inicio: Date; fin: Date }[] =>
  jornadas.map((j) => ({ inicio: new Date(j.inicio), fin: new Date(j.fin) }));

@Injectable()
export class TorneosService {
  constructor(
    private readonly repo: TorneosRepositorio,
    private readonly circuitos: CircuitosService,
    private readonly complejos: ComplejosService,
  ) {}

  // shortcut: trae todos los torneos del dueño en una consulta, sin paginar (el contrato no pagina);
  // cambiar si un dueño llega a cientos de torneos.
  async listar(duenoId: string, filtro: TorneoFiltro, ahora = new Date()): Promise<Torneo[]> {
    const filas = await this.repo.buscar(await this.circuitoIds(duenoId));
    return filas
      .filter((f) => !filtro.circuitoId || f.circuitoId === filtro.circuitoId)
      .filter((f) => !filtro.estado || estadoEfectivo(f, ahora) === filtro.estado)
      .map((f) => this.aTorneo(f, filas, ahora));
  }

  async ver(duenoId: string, id: string, ahora = new Date()): Promise<Torneo> {
    const { fila, otros } = await this.cargar(duenoId, id);
    return this.aTorneo(fila, otros, ahora);
  }

  async crear(duenoId: string, datos: TorneoEntrada, ahora = new Date()): Promise<Torneo> {
    const circuito = await this.controlarCircuito(duenoId, datos.circuitoId);
    const canchaIds = await this.canchasValidas(duenoId, datos.complejoId, datos.canchaIds);
    const id = await this.repo.crear(
      {
        circuitoId: datos.circuitoId,
        complejoId: datos.complejoId,
        nombre: datos.nombre,
        tipo: circuito.tipo,
        cupoParejas: datos.cupoParejas,
        inscripcionCierraEn: fechaFutura(new Date(datos.inscripcionCierraEn), ahora),
      },
      canchaIds,
      aFranjas(datos.jornadas),
    );
    return this.ver(duenoId, id, ahora);
  }

  async editar(
    duenoId: string,
    id: string,
    datos: TorneoEdicion,
    ahora = new Date(),
  ): Promise<Torneo> {
    const { fila } = await this.cargar(duenoId, id);
    const circuito = datos.circuitoId
      ? await this.controlarCircuito(duenoId, datos.circuitoId)
      : undefined;
    // Con otra sede y sin canchas en el pedido, el torneo pasa a usar todas las de la sede nueva.
    const otraSede = datos.complejoId !== undefined && datos.complejoId !== fila.complejoId;
    const canchaIds =
      datos.complejoId || datos.canchaIds
        ? await this.canchasValidas(
            duenoId,
            datos.complejoId ?? fila.complejoId,
            datos.canchaIds ?? (otraSede ? undefined : fila.canchas.map((c) => c.canchaId)),
          )
        : undefined;

    await this.repo.editar(id, (actual): CambiosTorneo => {
      const cierre = datos.inscripcionCierraEn ? new Date(datos.inscripcionCierraEn) : undefined;
      // Un campo enviado sin cambios no cuenta como edición: la web puede mandar el formulario entero.
      const cambiados = (Object.keys(datos) as (keyof TorneoEdicion)[]).filter((campo) => {
        if (campo === 'inscripcionCierraEn') {
          return cierre?.getTime() !== actual.inscripcionCierraEn.getTime();
        }
        if (campo === 'jornadas' || campo === 'canchaIds') return true;
        return datos[campo] !== actual[campo];
      });
      controlarEdicion(estadoEfectivo(actual, ahora), cambiados);
      if (cierre && cambiados.includes('inscripcionCierraEn')) fechaFutura(cierre, ahora);
      if (datos.cupoParejas !== undefined && datos.cupoParejas < actual._count.parejas) {
        throw invalido(
          'cupoParejas',
          `Hay ${actual._count.parejas} parejas confirmadas: el cupo no puede ser menor.`,
        );
      }
      return {
        datos: {
          circuitoId: datos.circuitoId,
          complejoId: datos.complejoId,
          nombre: datos.nombre,
          // El torneo toma el tipo de su circuito: al cambiar de circuito, el del nuevo (si no, falla la FK).
          tipo: circuito?.tipo,
          cupoParejas: datos.cupoParejas,
          inscripcionCierraEn: cierre,
        },
        canchaIds,
        jornadas: datos.jornadas && aFranjas(datos.jornadas),
      };
    });
    return this.ver(duenoId, id, ahora);
  }

  // RF-09 y CU-11: abre o reabre la inscripción. Al reabrir se borra el fixture y el link no cambia.
  async abrirInscripcion(
    duenoId: string,
    id: string,
    { inscripcionCierraEn }: AbrirInscripcion,
    ahora = new Date(),
  ): Promise<Torneo> {
    await this.cargar(duenoId, id);
    await this.repo.editar(id, (actual): CambiosTorneo => {
      const estado = transicionar(estadoEfectivo(actual, ahora), 'abrirInscripcion');
      const cierre = inscripcionCierraEn
        ? new Date(inscripcionCierraEn)
        : actual.inscripcionCierraEn;
      return {
        datos: {
          estado,
          inscripcionCierraEn: fechaFutura(cierre, ahora),
          codigoPublico: actual.codigoPublico ?? codigoPublicoNuevo(),
        },
        borrarFixture: actual.estado !== 'BORRADOR',
      };
    });
    return this.ver(duenoId, id, ahora);
  }

  // RF-31 y CU-11: cierra antes de la fecha. Las parejas no cambian y se siguen confirmando (P-07).
  async cerrarInscripcion(duenoId: string, id: string, ahora = new Date()): Promise<Torneo> {
    await this.cargar(duenoId, id);
    await this.repo.editar(id, (actual) => ({
      datos: { estado: transicionar(estadoEfectivo(actual, ahora), 'cerrarInscripcion') },
    }));
    return this.ver(duenoId, id, ahora);
  }

  // CU-15: desde cualquier estado anterior a finalizado. Las parejas quedan como estaban, así la
  // lista sigue disponible con los teléfonos.
  async cancelar(duenoId: string, id: string, ahora = new Date()): Promise<Torneo> {
    await this.cargar(duenoId, id);
    await this.repo.editar(id, (actual) => ({
      datos: { estado: transicionar(estadoEfectivo(actual, ahora), 'cancelar') },
    }));
    return this.ver(duenoId, id, ahora);
  }

  // Para la suspensión de un dueño (RF-29, CU-17). Repetirla no cambia nada (EC-28).
  async cerrarInscripcionesDe(duenoId: string): Promise<void> {
    await this.repo.cerrarInscripciones(
      await this.circuitoIds(duenoId),
      transiciones.cerrarInscripcion,
    );
  }

  // Para la carga manual de parejas (RF-17): las reglas del torneo, que tiene que ser del dueño.
  async paraCargar(duenoId: string, id: string): Promise<TorneoParaInscribir> {
    const circuitos = await this.circuitos.listar(duenoId);
    const [f] = await this.repo.buscar(
      circuitos.map((c) => c.id),
      { id },
    );
    const circuito = circuitos.find((c) => c.id === f?.circuitoId);
    if (!f || !circuito) throw noEncontrado();
    return {
      id,
      duenoId,
      tipo: f.tipo,
      circuito: {
        tipoCategoria: circuito.tipoCategoria,
        valorCategoria: circuito.valorCategoria,
      },
      cupoParejas: f.cupoParejas,
      parejasConfirmadas: f._count.parejas,
    };
  }

  // Para los otros módulos (EC-15, EC-25): el torneo es de un circuito del dueño.
  async esDelDueno(duenoId: string, id: string): Promise<boolean> {
    return (await this.repo.buscar(await this.circuitoIds(duenoId), { id })).length > 0;
  }

  // Para la confirmación de parejas, que lee el torneo bloqueado (ADR-06, ADR-11).
  controlarAntesDeEmpezar(
    t: Pick<Torneo, 'estado'> & { inscripcionCierraEn: Date },
    ahora: Date,
  ): void {
    controlarAntesDeEmpezar(estadoEfectivo(t, ahora));
  }

  // Para el fixture (P-10), que lee los torneos bloqueados.
  estadoAlDia(t: { estado: EstadoTorneo; inscripcionCierraEn: Date }, ahora: Date): EstadoTorneo {
    return estadoEfectivo(t, ahora);
  }

  estadoAlIniciar(
    t: { estado: EstadoTorneo; inscripcionCierraEn: Date },
    ahora: Date,
  ): EstadoTorneo {
    return transicionar(estadoEfectivo(t, ahora), 'iniciar');
  }

  estadoAlFinalizar(
    t: { estado: EstadoTorneo; inscripcionCierraEn: Date },
    ahora: Date,
  ): EstadoTorneo {
    return transicionar(estadoEfectivo(t, ahora), 'finalizar');
  }

  // RF-36: se puede cambiar o quitar en cualquier estado. imagen es null si pasó el tamaño máximo.
  async subirBanner(duenoId: string, id: string, imagen: Buffer | null): Promise<Torneo> {
    await this.cargar(duenoId, id);
    const ancho = imagen && anchoJpeg(imagen);
    if (!imagen || !ancho || ancho > BANNER_ANCHO_MAXIMO) {
      throw invalido(
        'banner',
        'El banner tiene que ser una imagen JPEG de hasta 500 KB y 1080 píxeles de ancho.',
      );
    }
    await this.repo.guardarBanner(id, imagen);
    return this.ver(duenoId, id);
  }

  async quitarBanner(duenoId: string, id: string): Promise<void> {
    await this.cargar(duenoId, id);
    await this.repo.quitarBanner(id);
  }

  // Portada pública (RF-09, RF-36). El fixture lo agrega PublicoService (P-12). Sin datos de los inscriptos (EC-44).
  // Devuelve también el id para que P-12 lea el fixture sin repetir la consulta.
  async verPublico(
    codigo: string,
    ahora = new Date(),
  ): Promise<{ id: string; torneo: TorneoPublico }> {
    const f = await this.publico(codigo);
    const otros = new Map(
      f.canchas
        .map((c) => c.cancha.complejo)
        .filter((c) => c.id !== f.complejoId)
        .map((c) => [c.id, { nombre: c.nombre, direccion: c.direccion }]),
    );
    const torneo: TorneoPublico = {
      nombre: f.nombre,
      tipo: f.tipo,
      estado: estadoEfectivo(f, ahora),
      circuito: {
        nombre: f.circuito.nombre,
        slug: f.circuito.slug,
        tipoCategoria: f.circuito.tipoCategoria,
        valorCategoria: f.circuito.valorCategoria,
      },
      complejo: f.complejo,
      otrosComplejos: [...otros.values()].sort((a, b) => a.nombre.localeCompare(b.nombre)),
      inscripcionCierraEn: aIsoArgentina(f.inscripcionCierraEn),
      cupoParejas: f.cupoParejas,
      parejasConfirmadas: f._count.parejas,
      bannerId: f.banner?.id ?? null,
      jornadas: f.jornadas.map((j) => ({
        inicio: aIsoArgentina(j.inicio),
        fin: aIsoArgentina(j.fin),
      })),
      fixture: null,
    };
    return { id: f.id, torneo };
  }

  // RF-35 y ADR-06: el link solo inscribe con la inscripción abierta y antes de la fecha de cierre.
  async paraInscribir(codigo: string, ahora = new Date()): Promise<TorneoParaInscribir> {
    const f = await this.publico(codigo);
    if (estadoEfectivo(f, ahora) !== 'INSCRIPCION_ABIERTA') {
      throw new ErrorApi('INSCRIPCION_CERRADA', 'La inscripción de este torneo está cerrada.');
    }
    return {
      id: f.id,
      duenoId: f.circuito.duenoId,
      tipo: f.tipo,
      circuito: {
        tipoCategoria: f.circuito.tipoCategoria,
        valorCategoria: f.circuito.valorCategoria,
      },
      cupoParejas: f.cupoParejas,
      parejasConfirmadas: f._count.parejas,
    };
  }

  // Cualquier banner por su id: es al azar y el panel del dueño también lo muestra en borrador.
  async verBanner(id: string): Promise<Uint8Array> {
    const imagen = await this.repo.banner(id);
    if (!imagen) throw noEncontrado('ese banner');
    return imagen;
  }

  // Un borrador no tiene página pública (SDD P-12).
  private async publico(codigo: string): Promise<TorneoPublicoFila> {
    const f = await this.repo.porCodigo(codigo);
    if (!f || f.estado === 'BORRADOR') throw noEncontrado();
    return f;
  }

  private async circuitoIds(duenoId: string): Promise<string[]> {
    return (await this.circuitos.listar(duenoId)).map((c) => c.id);
  }

  // Trae el torneo con los borradores del dueño, que hacen falta para el aviso de turnos.
  private async cargar(
    duenoId: string,
    id: string,
  ): Promise<{ fila: TorneoFila; otros: TorneoFila[] }> {
    const otros = await this.repo.buscar(await this.circuitoIds(duenoId), {
      OR: [{ id }, { estado: 'BORRADOR' }],
    });
    const fila = otros.find((f) => f.id === id);
    if (!fila) throw noEncontrado();
    return { fila, otros };
  }

  private async controlarCircuito(duenoId: string, circuitoId: string): Promise<Circuito> {
    const circuito = (await this.circuitos.listar(duenoId)).find((c) => c.id === circuitoId);
    if (!circuito) throw noEncontrado('ese circuito');
    return circuito;
  }

  // RF-07: canchas propias, de uno o más complejos, con al menos una de la sede principal.
  // Sin canchaIds se usan todas las de la sede.
  private async canchasValidas(
    duenoId: string,
    complejoId: string,
    canchaIds?: string[],
  ): Promise<string[]> {
    const complejos = await this.complejos.listar(duenoId);
    const sede = complejos.find((c) => c.id === complejoId);
    if (!sede) throw noEncontrado('ese complejo');
    const propias = new Set(complejos.flatMap((c) => c.canchas.map((x) => x.id)));
    if (canchaIds?.some((c) => !propias.has(c))) throw noEncontrado('alguna de las canchas');
    const elegidas = canchaIds ?? sede.canchas.map((c) => c.id);
    if (!sede.canchas.some((c) => elegidas.includes(c.id))) {
      throw invalido('canchaIds', 'Elegí al menos una cancha de la sede principal.');
    }
    return elegidas;
  }

  private aTorneo(f: TorneoFila, otros: TorneoFila[], ahora: Date): Torneo {
    const estado = estadoEfectivo(f, ahora);
    return {
      id: f.id,
      circuitoId: f.circuitoId,
      complejoId: f.complejoId,
      nombre: f.nombre,
      tipo: f.tipo,
      estado,
      cupoParejas: f.cupoParejas,
      parejasConfirmadas: f._count.parejas,
      inscripcionCierraEn: aIsoArgentina(f.inscripcionCierraEn),
      codigoPublico: f.codigoPublico,
      bannerId: f.banner?.id ?? null,
      jornadas: f.jornadas.map((j) => ({
        inicio: aIsoArgentina(j.inicio),
        fin: aIsoArgentina(j.fin),
      })),
      canchaIds: f.canchas.map((c) => c.canchaId),
      avisos: antesDeEmpezar.includes(estado) ? this.avisoDeTurnos(f, otros) : [],
    };
  }

  // RF-32 y RF-37: compara el cupo con los partidos, sumando los otros borradores que comparten
  // canchas en los mismos horarios (SDD P-05).
  private avisoDeTurnos(f: TorneoFila, otros: TorneoFila[]): Aviso[] {
    const candidatos = [f, ...otros.filter((o) => o.id !== f.id && o.estado === 'BORRADOR')];
    const { turnos, partidos } = turnosYPartidos(
      f.id,
      candidatos.map((t) => ({
        id: t.id,
        parejas: t.cupoParejas,
        canchaIds: t.canchas.map((c) => c.canchaId),
        jornadas: t.jornadas,
      })),
    );
    if (turnos >= partidos) return [];
    return [
      {
        codigo: 'TURNOS_INSUFICIENTES',
        mensaje: `Los turnos no alcanzan: hay ${turnos} para ${partidos} partidos.`,
      },
    ];
  }
}
