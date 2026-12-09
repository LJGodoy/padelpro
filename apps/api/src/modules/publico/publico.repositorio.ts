import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../common/prisma.service';

@Injectable()
export class PublicoRepositorio {
  constructor(private readonly prisma: PrismaService) {}

  // Sin filtro de dueño: el slug es público. Los borradores no se listan (SDD P-12).
  circuito(slug: string) {
    return this.prisma.circuito.findUnique({
      where: { slug },
      select: {
        id: true,
        nombre: true,
        tipo: true,
        tipoCategoria: true,
        valorCategoria: true,
        torneos: {
          where: { estado: { not: 'BORRADOR' } },
          orderBy: [{ creadoEn: 'desc' }, { id: 'asc' }],
          select: {
            codigoPublico: true,
            nombre: true,
            tipo: true,
            estado: true,
            inscripcionCierraEn: true,
          },
        },
      },
    });
  }
}
