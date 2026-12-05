# **Arquitectura y tecnologías: Sistema de gestión de circuitos de pádel**

Este documento registra con qué se construye el sistema, cómo se publica y por qué (ADR, registro de decisiones de arquitectura). Parte del PRD y del relevamiento, y usa sus mismos identificadores.  
El dueño del proyecto aprobó todas las decisiones el 3 de diciembre de 2026\.

## **1\. Resumen**

| Pieza | Tecnología | Dónde se publica |
| :---- | :---- | :---- |
| Aplicación web (pantallas) | React, Vite, TypeScript, Tailwind CSS | Vercel |
| API (reglas y datos) | NestJS, TypeScript, Prisma | Vercel, como función |
| Base de datos | PostgreSQL | Neon |
| Mails | API de Gmail | Cuenta de Gmail propia del sistema |
| Errores | Sentry | Sentry |

Cómo se conectan:

> 1. El navegador abre la aplicación web.  
> 2. La aplicación llama a la API en la misma dirección, bajo /api/v1. Vercel reenvía esas llamadas al proyecto de la API.  
> 3. La API valida los datos, aplica las reglas y lee o guarda en PostgreSQL.  
> 4. Si un dueño olvida su contraseña, la API le envía un mail con Gmail.

## **2\. Decisiones de base**

### **ADR-01 Proyecto nuevo en un solo repositorio**

**Estado:** Aceptada. **Requisitos:** todos.  
**Decisión.** El sistema se desarrolla de cero, en un repositorio pnpm con cuatro partes: apps/web (pantallas), apps/api (API), packages/shared (validaciones y tipos comunes) y e2e (pruebas de punta a punta).  
**Motivo.** El sistema de pádel anterior no contempla circuitos, listados de jugadores por dueño ni tres rankings por circuito. Con un solo repositorio, un cambio en un dato se hace una vez y vale para la API y las pantallas.  
**Alternativa descartada.** Adaptar el sistema anterior. Habría que rehacer la base de datos y buena parte de las pantallas.  
**Consecuencias.**

> * El sistema anterior queda como referencia y no se modifica.  
> * La estructura es la misma de AutoNota, así que se pueden reutilizar su configuración y sus partes comunes.

### **ADR-02 Pantallas con React**

**Estado:** Aceptada. **Requisitos:** RNF-01, RNF-02.  
**Decisión.** Aplicación de una sola página con React, Vite, React Router, TanStack Query, React Hook Form y Tailwind CSS. Se diseña primero para celular.  
**Motivo.** Son las tecnologías de AutoNota, ya probadas y publicadas.  
**Alternativa descartada.** Next.js. Junta pantallas y servidor en una sola aplicación, pero es distinto a lo que el equipo ya usa.  
**Consecuencias.**

> * Al compartir el link de un torneo en redes sociales, la vista previa es genérica: muestra el nombre del sistema y no el del torneo.

### **ADR-03 API con NestJS, en módulos**

**Estado:** Aceptada. **Requisitos:** todos los RF.  
**Decisión.** Una sola API REST en NestJS, dividida en módulos: cuentas, circuitos, complejos, torneos, inscripciones, jugadores, fixture, resultados, ranking, consulta pública y correo. Los datos de entrada se validan con esquemas Zod compartidos, y de ellos se genera la documentación OpenAPI.  
**Motivo.** Es un sistema chico para un equipo chico. Una sola aplicación es más simple de probar y publicar que varios servicios.  
**Alternativa descartada.** Microservicios. Agregan trabajo de publicación y no resuelven ningún problema de este sistema.  
**Consecuencias.**

> * Un módulo usa a otro solo a través de su servicio, nunca leyendo sus tablas directamente.

### **ADR-04 PostgreSQL con Prisma**

**Estado:** Aceptada. **Requisitos:** todos los RF.  
**Decisión.** Los datos se guardan en PostgreSQL, en Neon. Se accede con Prisma y cada cambio de estructura es una migración guardada en el repositorio.  
**Motivo.** Los datos están muy relacionados (circuito, torneo, pareja, partido) y los cupos necesitan transacciones.  
**Consecuencias.**

> * La API usa la conexión compartida (pooled) de Neon y las migraciones usan la directa.  
> * Las migraciones se aplican al publicar la versión de producción, nunca desde una versión de prueba.

## **3\. Publicación**

### **ADR-05 Todo en Vercel y Neon, con planes gratuitos**

**Estado:** Aceptada. **Requisitos:** RNF-01.  
**Decisión.** La aplicación web y la API son dos proyectos de Vercel. La base está en Neon. La API y la base se ubican en la misma región: San Pablo si los dos planes gratuitos la permiten y, si no, el este de Estados Unidos.  
**Motivo.** El dueño del proyecto pidió que no tenga costo. Render, donde está la API de AutoNota, da 750 horas gratuitas por mes para todos los servicios de la cuenta. AutoNota usa casi todas, y si se agotan se suspenden los dos sistemas.  
**Alternativa descartada.** Render gratuito, por el límite de horas.  
**Consecuencias.**

> * **El plan gratuito de Vercel no permite uso comercial.** Antes de cobrarles a los dueños hay que pasar al plan pago. El código no cambia.  
> * Si se supera el uso gratuito de Vercel (por mes, 1 millón de llamadas y 4 horas de procesamiento), el sistema puede quedar pausado hasta 30 días o hasta pasar al plan pago.  
> * Neon gratuito incluye 1 GB de datos y 100 horas de cómputo por mes. La base se suspende tras 5 minutos sin uso, así que la primera visita después de una pausa tarda un poco más.

### **ADR-06 Cierre de la inscripción sin tareas programadas**

**Estado:** Aceptada. **Requisitos:** RF-31.  
**Decisión.** Desde que pasa la fecha de cierre, la API toma la inscripción como cerrada en todas sus operaciones, aunque el estado guardado siga siendo el de inscripción abierta.  
**Motivo.** En Vercel la API no queda encendida, por lo que no puede llevar sus propios relojes. Así la inscripción cierra justo a su hora y no hace falta ningún otro servicio.  
**Alternativa descartada.** Una tarea programada que cierre las inscripciones. Agrega un servicio y cierra con demora.  
**Consecuencias.**

> * El estado de un torneo se obtiene siempre con una misma función, que tiene en cuenta la fecha.

### **ADR-07 Mails con Gmail**

**Estado:** Aceptada. **Requisitos:** RF-01, RNF-03.  
**Decisión.** El único mail que envía el sistema es el que permite a un dueño recuperar su contraseña. Se envía en el momento, con la API de Gmail, desde una cuenta creada para el sistema.  
**Motivo.** No tiene costo y ya funciona en AutoNota.  
**Alternativa descartada.** Un servicio de mails con dominio propio. Llega mejor, pero el dominio se paga.  
**Consecuencias.**

> * **El mail puede llegar a spam. La pantalla pide revisar el correo no deseado.**  
> * El envío está separado del resto del código, para poder cambiar de servicio sin tocar lo demás.

## **4\. Cuentas y datos personales**

### **ADR-08 Acceso de dueños y del administrador**

**Estado:** Aceptada. **Requisitos:** RF-01, RF-29.  
**Decisión.** Los dueños y el administrador general ingresan con mail y contraseña. La contraseña se guarda cifrada con Argon2. La sesión usa una credencial de 15 minutos que se renueva con una cookie segura.  
**Motivo.** Es el mismo esquema de AutoNota y no depende de un servicio externo.  
**Consecuencias.**

> * Al suspender una cuenta se anulan sus sesiones. El dueño queda afuera en 15 minutos como máximo.  
> * La cuenta del administrador general se crea con un comando al instalar el sistema.

### **ADR-09 Datos separados por dueño**

**Estado:** Aceptada. **Requisitos:** RF-21, RF-22, RN-12.  
**Decisión.** Todos los dueños comparten la misma base. Cada circuito, complejo y jugador guarda a qué dueño pertenece, y la API filtra siempre por el dueño de la sesión. El DNI es único dentro del listado de cada dueño, no en todo el sistema.  
**Motivo.** Es lo que define el relevamiento: un jugador puede ser de 6ta con un dueño y de 7ma con otro.  
**Alternativa descartada.** Una base por dueño. Multiplica el mantenimiento sin necesidad.  
**Consecuencias.**

> * Hay pruebas automáticas que comprueban que un dueño no puede ver ni modificar datos de otro.

### **ADR-10 Protección de la inscripción pública**

**Estado:** Aceptada. **Requisitos:** RF-12, RNF-04.  
**Decisión.** La búsqueda por DNI y la inscripción tienen un límite de intentos por visitante.  
**Motivo.** La búsqueda por DNI es pública y permitiría averiguar nombres probando números.  
**Consecuencias.**

> * Los intentos se cuentan en PostgreSQL, porque en Vercel las copias de la API no comparten memoria.  
> * Las páginas públicas reciben solo nombre y apellido. El DNI y el teléfono nunca salen de la API hacia ellas.

## **5\. Reglas del torneo**

### **ADR-11 Confirmación a cargo del dueño**

**Estado:** Aceptada. **Requisitos:** RF-08, RF-16, RF-30.  
**Decisión.** El dueño contacta a cada pareja por fuera del sistema y la marca como confirmada. Al marcarla, la API bloquea el torneo por un instante y comprueba que quede cupo.  
**Motivo.** Es la forma en que trabajan los organizadores. El bloqueo evita pasarse del cupo si se confirman dos parejas a la vez desde distintos dispositivos.  
**Consecuencias.**

> * Ninguna pareja pierde su lugar porque un mail no llegó.  
> * Las parejas que carga el dueño pasan por la misma comprobación.

### **ADR-12 Reglas de competencia separadas de la base**

**Estado:** Aceptada. **Requisitos:** RF-15, RF-23 a RF-26, RF-33, RF-37.  
**Decisión.** La elegibilidad, el armado de zonas, la llave, los horarios, las posiciones y los puntos se programan como funciones que reciben datos y devuelven un resultado, sin consultar la base.  
**Motivo.** Es la parte más compleja del sistema. Así cada regla se prueba con muchos casos en segundos.  
**Consecuencias.**

> * Cada regla del relevamiento tiene al menos una prueba con su identificador (por ejemplo, RN-03).  
> * El resultado de cada sorteo se guarda, para que volver a calcular no lo cambie.  
> * Los horarios se asignan en orden, buscando partidos seguidos para cada pareja. No se garantiza la mejor combinación posible: el dueño la ajusta a mano (RF-34).  
> * Los torneos que comparten canchas los mismos días se programan en un solo cálculo, así que hay que cerrar antes todas sus inscripciones.  
> * Un torneo admite hasta 64 parejas, en zonas de la A a la P.

### **ADR-13 Ranking calculado**

**Estado:** Aceptada. **Requisitos:** RF-03, RF-26, RF-28, RN-14, RN-15.  
**Decisión.** Cuando el dueño confirma el cierre del torneo, se guardan los puntos de cada jugador en ese torneo. El ranking es la suma de esos puntos por circuito, tipo y año.  
**Motivo.** Sin un total guardado aparte, no puede haber diferencias entre el total y los torneos.  
**Alternativa descartada.** Guardar un total por jugador y reiniciarlo el 1 de enero.  
**Consecuencias.**

> * El reinicio anual no necesita ninguna tarea: cambia el año que se consulta.  
> * Un torneo cuenta para el año de su último día de juego, aunque se cierre después.

### **ADR-14 Fechas y horas**

**Estado:** Aceptada. **Requisitos:** RF-24, RF-31, RF-32.  
**Decisión.** Las fechas y horas se guardan en horario universal (UTC) y se muestran siempre en hora de Argentina.  
**Motivo.** Los servidores están en otra zona horaria, y el celular del visitante también podría estarlo.  
**Consecuencias.**

> * Una única utilidad hace todas las conversiones.

### **ADR-15 Consulta pública con copia temporal**

**Estado:** Aceptada. **Requisitos:** RF-27, RF-28.  
**Decisión.** Las respuestas públicas (zonas, llave y ranking) se guardan 30 segundos en la red de Vercel.  
**Motivo.** Durante un torneo, muchas personas miran lo mismo a la vez. Con la copia, la mayoría de las visitas no llega a la API ni a la base, y se cuida el uso gratuito.  
**Alternativa descartada.** Actualización en vivo. Cuesta más y el PRD no la pide.  
**Consecuencias.**

> * Un resultado recién cargado puede tardar unos 30 segundos en verse. El dueño lo ve al instante en su panel.

### **ADR-16 Banner del torneo guardado en la base**

**Estado:** Aceptada. **Requisitos:** RF-36.  
**Decisión.** El banner se guarda en PostgreSQL como una imagen JPEG de hasta 500 KB. El navegador la achica antes de subirla.  
**Motivo.** No agrega otro servicio ni otra cuenta, y la imagen queda incluida en las copias de respaldo.  
**Alternativa descartada.** Un servicio de archivos. Conviene si hay muchas imágenes, y acá hay una por torneo.  
**Consecuencias.**

* Con 1 GB gratuito en Neon entran unos 2.000 banners del tamaño máximo. Si hace falta más, se mudan a un servicio de archivos.  
* La red de Vercel guarda una copia de cada imagen, así que casi ninguna visita llega a la base.

## **6\. Versiones**

Se parte de las versiones de AutoNota, que ya funcionan juntas: React 19, Vite 6, Tailwind CSS 4, NestJS 11, Prisma 6, Zod 3.25, TypeScript 5.7 y PostgreSQL 16\. Las versiones exactas quedan fijadas en el archivo de dependencias del repositorio. Para Node.js se usa la 22 LTS, también disponible en Vercel.

## **7\. Qué hace falta antes de publicar**

> * Crear la cuenta de Gmail del sistema y autorizar el envío de mails.  
> * Crear los dos proyectos en Vercel y la base en Neon, con las cuentas del dueño del proyecto.  
> * Confirmar si San Pablo está disponible en los dos planes gratuitos. La región de Neon no se puede cambiar después de crear la base.  
> * Revisar cuánto tiempo hacia atrás permite restaurar Neon gratuito y, si es poco, programar una copia de respaldo.

Los límites de los servicios gratuitos se consultaron el 3 de diciembre de 2026 y pueden cambiar: [Vercel](https://vercel.com/docs/plans/hobby), [Neon](https://neon.com/faqs/free-plan-limits-and-quotas), [Render](https://render.com/docs/free) y [Gmail](https://support.google.com/mail/answer/22839).