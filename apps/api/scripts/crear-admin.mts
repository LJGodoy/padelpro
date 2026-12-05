// Crea la cuenta del administrador general (ADR-08). Node 22 ejecuta el TypeScript directo.
// Uso: pnpm --filter @padelpro/api crear-admin <mail>
// La contraseña se toma de ADMIN_PASSWORD o se pide por teclado, para que no quede en el historial.
import { createInterface } from 'node:readline/promises';
import { hash } from '@node-rs/argon2';
import { mensajesZod, registroSchema } from '@padelpro/shared';
import { PrismaClient } from '@prisma/client';

const salir = (mensaje: string, codigo: number): never => {
  process.stdout.write(`${mensaje}\n`);
  process.exit(codigo);
};

async function pedirPassword(): Promise<string> {
  if (process.env.ADMIN_PASSWORD) return process.env.ADMIN_PASSWORD;
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  try {
    return await rl.question('Contraseña del administrador (8 a 100 caracteres): ');
  } finally {
    rl.close();
  }
}

const email = process.argv[2];
if (!email) salir('Uso: pnpm --filter @padelpro/api crear-admin <mail>', 1);
const datos = registroSchema
  .pick({ email: true, password: true })
  .safeParse({ email, password: await pedirPassword() }, { errorMap: mensajesZod });
if (!datos.success) {
  salir(datos.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('\n'), 1);
} else {
  const prisma = new PrismaClient();
  try {
    const existente = await prisma.usuario.findUnique({ where: { email: datos.data.email } });
    if (existente?.rol === 'ADMIN') salir('El administrador ya existe. No se cambió nada.', 0);
    // Una cuenta de dueño con ese mail no se convierte en administrador sin que alguien lo decida.
    if (existente) salir('Ese mail ya es de una cuenta de dueño. Usá otro.', 1);
    await prisma.usuario.create({
      data: {
        rol: 'ADMIN',
        nombre: 'Administrador',
        apellido: 'General',
        email: datos.data.email,
        passwordHash: await hash(datos.data.password),
      },
    });
    salir('Administrador creado.', 0);
  } finally {
    await prisma.$disconnect();
  }
}
