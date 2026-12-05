# **Estándares de código y Definition of Done: Sistema de gestión de circuitos de pádel**

Este documento dice cómo se escribe el código del sistema y qué tiene que cumplir cada parte para darse por terminada (Definition of Done). Lo tiene que respetar cualquiera que programe, sea una persona o una IA.  
Cada regla tiene un identificador (EC-01, EC-02…) para poder citarla. Los demás identificadores vienen de los otros documentos: RF, RN y RNF del PRD, ADR de la arquitectura y CU de los casos de uso.

## **1\. Cómo se trabaja**

| Regla | Qué se exige |
| :---- | :---- |
| EC-01 | Antes de programar una parte se leen sus requisitos, su caso de uso, sus tablas y sus operaciones de la API. |
| EC-02 | Si la documentación no define algo que cambia lo que ve o puede hacer un usuario, se le pregunta al dueño del proyecto. Los detalles técnicos menores se resuelven con la opción más simple. |
| EC-03 | Si dos documentos se contradicen, se avisa. Mientras tanto, para el comportamiento vale el PRD. |
| EC-04 | Si el código tiene que apartarse de un documento, el documento se corrige en el mismo momento. |
| EC-05 | Se hace solo lo que pide la documentación. Las ideas nuevas se proponen, no se programan. |

## **2\. Código simple**

Son las reglas de Ponytail, el complemento que se va a usar al programar.

| Regla | Qué se exige |
| :---- | :---- |
| EC-06 | Se busca el cambio más chico que resuelva todo el problema. Antes de escribir algo nuevo se usa, en este orden: lo que ya existe en el proyecto, lo que trae el lenguaje o el navegador, y las dependencias ya instaladas. |
| EC-07 | No se agregan opciones, capas ni código "para más adelante". |
| EC-08 | Una dependencia nueva necesita un motivo escrito en el commit. No se agrega para ahorrar unas pocas líneas. |
| EC-09 | Un error se corrige en su origen, después de revisar todos los lugares que usan esa función. |
| EC-10 | Los comentarios explican por qué, en una línea. Lo que hace el código se entiende leyéndolo. |
| EC-11 | Un atajo con un límite conocido se marca con // shortcut: \[límite\], \[cuándo cambiarlo\]. |
| EC-12 | Nunca se recorta en validación de datos, seguridad, accesibilidad ni en el manejo de errores que evita perder datos. |

## **3\. Organización y nombres**

| Carpeta | Qué contiene |
| :---- | :---- |
| apps/api/src/modules/\[módulo\] | Controladores, servicios, acceso a datos y pruebas de cada módulo |
| apps/api/src/reglas | Reglas de competencia, sin acceso a la base (ADR-12) |
| apps/api/src/common | Errores, fechas, sesión y otras partes comunes |
| apps/api/prisma | Esquema y migraciones |
| apps/api/test/integration | Pruebas contra PostgreSQL |
| apps/web/src/features/\[módulo\] | Pantallas, formularios y llamadas a la API de cada módulo |
| apps/web/src/components | Componentes que usa más de un módulo |
| packages/shared | Validaciones Zod y tipos que comparten la API y las pantallas |
| e2e | Pruebas de punta a punta |

| Regla | Qué se exige |
| :---- | :---- |
| EC-13 | Los nombres van en español y usan las palabras del PRD: circuito, torneo, pareja, zona, llave. Se mantienen en inglés los términos propios de cada tecnología, como controller o service. |
| EC-14 | Variables y funciones en camelCase, clases, tipos y componentes en PascalCase, tablas y columnas en snake\_case. Los nombres de tablas y columnas son los del modelo de datos. |
| EC-15 | Un módulo usa a otro solo a través de su servicio (ADR-03). |
| EC-16 | Los textos que ve el usuario van en español rioplatense, claros y sin términos técnicos. |

## **4\. TypeScript y formato**

| Regla | Qué se exige |
| :---- | :---- |
| EC-17 | TypeScript en modo estricto. No se usa any. Los tipos de datos que entran o salen se obtienen de los esquemas Zod, no se escriben dos veces. |
| EC-18 | El formato lo aplica Prettier: comillas simples, punto y coma, 100 caracteres por línea y 2 espacios. |
| EC-19 | ESLint no puede dar errores ni advertencias. No se desactiva una regla sin un comentario que explique el motivo. |
| EC-20 | No se usa console. La API registra con el logger de NestJS. |

## **5\. API**

| Regla | Qué se exige |
| :---- | :---- |
| EC-21 | Las rutas, los datos y los códigos de respuesta son los de openapi.yaml. |
| EC-22 | Todo dato que entra se valida con Zod antes de usarse, aunque la pantalla ya lo haya validado. |
| EC-23 | El controlador recibe y responde, el servicio decide y el repositorio lee y guarda. |
| EC-24 | Los errores previstos se lanzan con una clase común, y un único filtro les da el formato definido en la API. Un error no previsto se informa a Sentry y responde un mensaje genérico, sin detalles internos. |
| EC-25 | Cada operación privada filtra por el dueño de la sesión (ADR-09). |
| EC-26 | Las reglas de competencia son funciones que reciben datos y devuelven un resultado. No leen la base ni la hora actual: las reciben. El azar del sorteo también se recibe, para poder repetirlo en las pruebas. |
| EC-27 | Los plazos, como el cierre de la inscripción, se controlan en cada operación (ADR-06). |
| EC-28 | Repetir una operación por error, por ejemplo con un doble toque, no repite sus efectos. |

## **6\. Base de datos**

| Regla | Qué se exige |
| :---- | :---- |
| EC-29 | Todo cambio de estructura es una migración de Prisma. Una migración ya publicada no se edita: se agrega otra. |
| EC-30 | Las restricciones, los índices y la vista ranking del modelo de datos se crean en la base, aunque la API también controle esas reglas. Lo que Prisma no puede expresar se escribe en SQL dentro de la migración. |
| EC-31 | Las operaciones que cambian varias tablas a la vez van en una transacción. Las que confirman parejas bloquean el torneo (ADR-11). |
| EC-32 | No se envían mails dentro de una transacción. |
| EC-33 | No se consulta la base dentro de un ciclo si se puede traer todo en una consulta. Los listados que pueden crecer se paginan. |
| EC-34 | Las fechas con hora se guardan en UTC y se convierten solo con la utilidad común (ADR-14). |

## **7\. Pantallas**

| Regla | Qué se exige |
| :---- | :---- |
| EC-35 | Se diseña primero para celular. Todo funciona desde 360 píxeles de ancho sin desplazar la página hacia los costados. La llave y las tablas anchas se desplazan dentro de su propio recuadro. |
| EC-36 | Los botones y enlaces que se tocan miden al menos 44 por 44 píxeles. |
| EC-37 | Cada pantalla que carga datos resuelve cuatro estados: cargando, vacío, con error (con opción de reintentar) y con datos. |
| EC-38 | Cada campo tiene su etiqueta visible y muestra su error al lado. Un error no borra lo que el usuario ya escribió. |
| EC-39 | Mientras se envía un formulario, el botón queda desactivado para no enviarlo dos veces. |
| EC-40 | Lo que no se puede deshacer pide confirmación y dice qué se va a perder. |
| EC-41 | Todo se puede usar con teclado, el texto tiene un contraste de al menos 4,5 a 1 y ningún dato depende solo del color. |
| EC-42 | Los datos de la API se leen y actualizan con TanStack Query. No se copian a otro estado. |

## **8\. Seguridad y datos personales**

| Regla | Qué se exige |
| :---- | :---- |
| EC-43 | Las claves van en variables de entorno y nunca en el repositorio. .env.example lista cuáles hacen falta, sin valores reales. |
| EC-44 | Las páginas públicas reciben solo nombre y apellido. El DNI y el teléfono no salen de la API hacia ellas (ADR-10). |
| EC-45 | Los registros y Sentry no guardan DNI, teléfono, mail ni contraseñas. |
| EC-46 | Los datos de prueba son inventados. Nunca se copian datos reales de jugadores. |
| EC-47 | Las contraseñas se guardan con Argon2, y las credenciales de sesión y de recuperación se guardan solo como huella (hash). |

## **9\. Pruebas**

| Tipo | Qué prueba | Herramienta |
| :---- | :---- | :---- |
| Unitarias | Reglas de competencia y decisiones de los servicios | Jest (\*.spec.ts) |
| De integración | Operaciones de la API contra PostgreSQL | Jest (\*.int-spec.ts) |
| De pantallas | Formularios y componentes con lógica propia | Vitest (\*.test.tsx) |
| De punta a punta | Los recorridos principales, en tamaño de celular | Playwright |

| Regla | Qué se exige |
| :---- | :---- |
| EC-48 | Cada regla RN tiene al menos una prueba que empieza con su identificador, por ejemplo RN-03: …. |
| EC-49 | Las pruebas cubren también los casos límite: 64 parejas, zonas de 3, empates, W.O. y plazos que vencen justo a su hora. |
| EC-50 | Cada módulo con datos privados prueba que un dueño no puede ver ni modificar los datos de otro. |
| EC-51 | Se prueba que confirmar dos parejas a la vez no supera el cupo. |
| EC-52 | Al corregir un error se agrega la prueba que lo habría detectado. |
| EC-53 | No se exige un porcentaje de cobertura. Los cambios triviales no necesitan prueba. |
| EC-54 | No se borra, saltea ni debilita una prueba para que pase. Si la prueba está mal, se explica por qué en el commit. |

Los recorridos de punta a punta son cuatro:

> 1. Inscripción de una pareja, confirmación por parte del dueño, hasta completar el cupo.  
> 2. Creación del circuito y del torneo, y armado del fixture.  
> 3. Carga de resultados, llave y cierre del torneo con sus puntos.  
> 4. Consulta pública de zonas, llave y ranking.

## **10\. Commits y publicación**

| Regla | Qué se exige |
| :---- | :---- |
| EC-55 | Los mensajes siguen Conventional Commits, en español y con el módulo: feat(torneos): cerrar la inscripción a la fecha límite. Tipos: feat, fix, refactor, test, docs, chore, style y perf. |
| EC-56 | Cada commit hace una sola cosa y deja el proyecto funcionando. |
| EC-57 | Cada parte se trabaja en su propia rama y se une a main cuando cumple la Definition of Done. Lo que llega a main se publica. |
| EC-58 | Al hacer el commit se revisan solos el formato, ESLint y el mensaje. Esa revisión no se saltea. |
| EC-59 | Las migraciones se aplican solo al publicar en producción (ADR-04). Una migración que borra datos necesita el permiso del dueño del proyecto y una copia de respaldo previa. |

## **11\. Definition of Done**

pnpm verify ejecuta la revisión de tipos, ESLint, las pruebas unitarias, de pantallas y de integración, y la compilación.  
**Una parte está terminada cuando:**

> 1. Cumple todos los requisitos RF que le tocan, con sus criterios de aceptación del PRD.  
> 2. Sigue su caso de uso, incluidos los caminos alternativos y los errores.  
> 3. pnpm verify termina sin errores ni advertencias.  
> 4. Sus reglas RN tienen pruebas con su identificador.  
> 5. Si tiene datos privados, está probado que otro dueño no accede a ellos.  
> 6. Si tiene pantallas, se usaron en un navegador a 360 píxeles y en escritorio, con datos, sin datos y con un error.  
> 7. Si completa un recorrido principal, su prueba de punta a punta pasa.  
> 8. La API coincide con openapi.yaml y la base con el modelo de datos. Si algo cambió, el documento está corregido.  
> 9. No quedan textos de prueba, código sin usar ni tareas pendientes sin avisar.  
> 10. Se informó qué se hizo, qué no se pudo comprobar y qué atajos quedaron.

Si un punto no se cumple, la parte no está terminada y se informa cuál falta. "Funciona en mi máquina" o "debería funcionar" no alcanza: hay que haberlo ejecutado.  
**El sistema está listo para usarse cuando, además:**

> 1. Están terminados los requisitos RF-01 a RF-39.  
> 2. Pasan las cuatro pruebas de punta a punta.  
> 3. Está publicado, y en la versión publicada se probó una inscripción completa y la recuperación de una contraseña, con un mail real.  
> 4. Sentry recibió un error de prueba.  
> 5. Se probó restaurar una copia de la base.  
> 6. El archivo README explica cómo instalar, probar y publicar el sistema.  
> 7. El dueño del proyecto lo probó desde su celular y dio el visto bueno.