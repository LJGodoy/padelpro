import { Injectable } from '@nestjs/common';
import type { Prisma, Usuario } from '@prisma/client';
import { PrismaService } from '../../common/prisma.service';
import type { DatosDemo } from './demo.datos';

@Injectable()
export class DemoRepositorio {
  constructor(private readonly prisma: PrismaService) {}

  // Una sola transacción por lotes (pocas idas y vueltas con la base): primero borra las demos
  // vencidas con todos sus datos, en el orden que piden las claves foráneas (casi todas NO ACTION),
  // y después guarda la nueva. Nunca toca cuentas sin demo_hasta.
  async reemplazarVencidas(
    usuario: Prisma.UsuarioCreateInput,
    d: DatosDemo,
    ahora: Date,
  ): Promise<Usuario> {
    const dueno = { demoHasta: { lt: ahora } };
    const torneo = { circuito: { dueno } };
    const p = this.prisma;
    const resultado = await p.$transaction([
      p.puntaje.deleteMany({ where: { torneo } }),
      p.partido.deleteMany({ where: { torneo } }), // los sets se van en cascada
      p.parejaJugador.deleteMany({ where: { pareja: { torneo } } }),
      p.pareja.deleteMany({ where: { torneo } }),
      p.torneo.deleteMany({ where: { circuito: { dueno } } }), // zonas, jornadas, canchas y banner en cascada
      p.cambioCategoria.deleteMany({ where: { OR: [{ jugador: { dueno } }, { autor: dueno }] } }),
      p.jugador.deleteMany({ where: { dueno } }),
      p.circuito.deleteMany({ where: { dueno } }),
      p.cancha.deleteMany({ where: { complejo: { dueno } } }),
      p.complejo.deleteMany({ where: { dueno } }),
      p.usuario.deleteMany({ where: dueno }), // sesiones y tokens en cascada
      p.usuario.create({ data: usuario }),
      p.complejo.createMany({ data: d.complejos }),
      p.cancha.createMany({ data: d.canchas }),
      p.circuito.createMany({ data: d.circuitos }),
      p.jugador.createMany({ data: d.jugadores }),
      p.torneo.createMany({ data: d.torneos }),
      p.torneoCancha.createMany({ data: d.torneoCanchas }),
      p.jornada.createMany({ data: d.jornadas }),
      p.zona.createMany({ data: d.zonas }),
      p.pareja.createMany({ data: d.parejas }),
      p.parejaJugador.createMany({ data: d.parejaJugadores }),
      p.partido.createMany({ data: d.partidos }),
      p.setPartido.createMany({ data: d.sets }),
      p.puntaje.createMany({ data: d.puntajes }),
      p.cambioCategoria.createMany({ data: d.cambiosCategoria }),
    ]);
    return resultado[11] as Usuario;
  }
}
