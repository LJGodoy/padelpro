# **Casos de uso: Sistema de gestión de circuitos de pádel**

Describe paso a paso qué hacen las personas y el sistema en cada situación. Los casos con varias piezas en juego incluyen un diagrama de secuencia. En los diagramas, "Web" es la aplicación que se ve en el navegador, "API" es el servidor y "Base" es la base de datos.  
Los requisitos están en el PRD y las operaciones, en el documento de la API.

## **1\. Estados**

### **1.1 Torneo**

![][image1]  
El dueño puede cancelar el torneo desde cualquier estado anterior a "Finalizado".

### **1.2 Pareja**

![][image2]  
Solo las parejas confirmadas ocupan un lugar. Una pareja cargada por el dueño con el cupo completo queda "Anotada".

## **2\. Preparar el circuito**

### **CU-01 Registrarse e ingresar**

**Actor:** dueño. **Requisitos:** RF-01, RF-29.  
**Operaciones:** POST /auth/registro, POST /auth/login, POST /auth/refresh, POST /auth/logout, POST /auth/recuperar, POST /auth/restablecer.

> 1. El dueño carga nombre, apellido, mail y contraseña.  
> 2. El sistema crea la cuenta e inicia la sesión.  
> 3. Las próximas veces ingresa con su mail y contraseña.

**Otros casos:**

> * El mail ya tiene una cuenta: el sistema lo informa y ofrece ingresar.  
> * Olvidó la contraseña: pide un mail con un enlace y carga una nueva.  
> * La cuenta está suspendida: no puede ingresar y el sistema se lo informa.

**Resultado:** el dueño ve su panel, con sus datos solamente.

### **CU-02 Crear un circuito**

**Actor:** dueño. **Requisitos:** RF-02, RF-03.  
**Operaciones:** POST /circuitos, GET /circuitos, PATCH /circuitos/{id}.

> 1. El dueño carga el nombre, elige el tipo (femenino, masculino o mixto) y elige categoría pura o suma.  
> 2. Elige el valor: de 8va a 1ra, o el número de la suma.  
> 3. El sistema crea el circuito y su página pública.

**Otros casos:**

> * Después de crearlo solo se puede cambiar el nombre.

**Resultado:** el circuito queda listo para tener torneos, con su ranking anual vacío.

### **CU-03 Cargar complejos y canchas**

**Actor:** dueño. **Requisitos:** RF-04, RF-05.  
**Operaciones:** POST /complejos, GET /complejos, PATCH /complejos/{id}, POST /complejos/{id}/canchas.

> 1. El dueño carga el nombre y la dirección del complejo.  
> 2. Agrega las canchas, cada una con su nombre o número.

**Otros casos:**

> * Ya hay una cancha con ese nombre en el complejo: el sistema pide otro.

**Resultado:** el complejo se puede elegir al crear un torneo.

### **CU-04 Corregir los datos de un jugador**

**Actor:** dueño. **Requisitos:** RF-21, RF-22.  
**Operaciones:** GET /jugadores, PATCH /jugadores/{id}, GET /jugadores/{id}/categorias.

> 1. El dueño busca al jugador por nombre, apellido o DNI.  
> 2. Corrige sus datos o cambia su categoría.  
> 3. Si cambió la categoría, el sistema lo guarda en el historial.

**Otros casos:**

> * El jugador conserva los puntos ganados y las inscripciones que ya tenía.

**Resultado:** la categoría nueva vale para todos los circuitos de ese dueño y no cambia la de otros dueños.

## **3\. Organizar la inscripción**

### **CU-05 Crear un torneo y abrir la inscripción**

**Actor:** dueño. **Requisitos:** RF-06, RF-07, RF-08, RF-09, RF-31, RF-32, RF-35, RF-36.  
**Operaciones:** POST /torneos, GET /torneos, GET /torneos/{id}, PATCH /torneos/{id}, PUT /torneos/{id}/banner, DELETE /torneos/{id}/banner, POST /torneos/{id}/abrir-inscripcion.  
**Antes de empezar:** el dueño tiene un circuito y un complejo con canchas.

> 1. El dueño elige el circuito, que le da el tipo al torneo, y la sede principal. Puede sumar otros complejos y desmarcar canchas.  
> 2. Carga el cupo, la fecha de cierre y los días y horarios de juego.  
> 3. El sistema guarda el torneo en borrador.  
> 4. Si quiere, el dueño sube el banner. Lo puede cambiar o quitar en cualquier momento.  
> 5. El dueño abre la inscripción.  
> 6. El sistema muestra el link público y el dueño lo comparte.

**Otros casos:**

> * Los turnos no alcanzan para todos los partidos: el sistema avisa y permite seguir.

**Resultado:** el torneo recibe inscripciones desde el link.

### **CU-06 Inscribir una pareja**

**Actor:** jugador. **Requisitos:** RF-10, RF-11, RF-12, RF-13, RF-14, RF-15.  
**Operaciones:** GET /publico/torneos/{codigo}, GET /publico/banners/{id}, POST /publico/torneos/{codigo}/buscar-jugador, POST /publico/torneos/{codigo}/parejas.  
**Antes de empezar:** el torneo tiene la inscripción abierta.

> 1. El jugador abre el link y elige "Ya jugué" o "Soy nuevo/a" para cada integrante.  
> 2. Con "Ya jugué" ingresa el DNI y confirma el nombre que aparece. Con "Soy nuevo/a" completa los datos.  
> 3. Con los dos cargados, toca "Inscribirse".  
> 4. El sistema controla las reglas y anota a la pareja.  
> 5. La pantalla avisa que el organizador los va a contactar para confirmar.

**Otros casos:**

> * El DNI no está en el listado: el sistema ofrece pasar a "Soy nuevo/a".  
> * Un jugador nuevo carga un DNI que ya está en el listado: el sistema ofrece seguir con "Ya jugué".  
> * Un jugador ya está en otra pareja del torneo, o la pareja no cumple las reglas: no se inscribe y el sistema explica el motivo.  
> * El cupo está completo: la pareja se puede anotar igual, y la pantalla le avisa que queda en lista de espera.  
> * Hay demasiados intentos seguidos: el sistema pide esperar.

**Resultado:** la pareja queda al final de la lista de inscriptos. Todavía no ocupa un lugar.  
![][image3]

### **CU-07 Confirmar a las parejas**

**Actor:** dueño. **Requisitos:** RF-08, RF-16, RF-19.  
**Operaciones:** GET /torneos/{id}/parejas, PUT /parejas/{id}/confirmacion.  
**Antes de empezar:** hay parejas anotadas y el torneo no empezó.

> 1. El dueño abre la lista de inscriptos, ordenada de la primera a la última en anotarse, con el teléfono de cada jugador.  
> 2. Le escribe a cada pareja, por fuera del sistema.  
> 3. Cuando una le responde que juega, la marca como confirmada.

**Otros casos:**

> * El cupo está completo: el sistema no la confirma y lo informa. El dueño puede subir el cupo.  
> * La marcó por error, o la pareja se arrepiente: la desmarca y vuelve a su lugar en la lista.  
> * No responde, o no va a jugar: la puede dejar anotada o darla de baja.  
> * Ya había fixture: hay que volver a armarlo.

**Resultado:** la pareja confirmada ocupa un lugar y juega el torneo.  
![][image4]

### **CU-08 Cubrir un lugar que se libera**

**Actor:** dueño. **Requisitos:** RF-18, RF-30.  
**Operaciones:** DELETE /parejas/{id}, PUT /parejas/{id}/confirmacion.  
**Antes de empezar:** el cupo está completo, hay parejas anotadas sin confirmar y el torneo no empezó.

> 1. Una pareja confirmada avisa que no juega y el dueño la da de baja.  
> 2. El dueño le escribe a la primera pareja de la lista que sigue sin confirmar.  
> 3. Si responde que juega, la marca como confirmada.

**Otros casos:**

> * No puede jugar: le escribe a la siguiente.  
> * No quedan parejas anotadas: el dueño puede cargar una a mano (CU-09).

**Resultado:** el lugar queda ocupado.

### **CU-09 Gestionar inscriptos y pagos**

**Actor:** dueño. **Requisitos:** RF-17, RF-19, RF-20.  
**Operaciones:** GET /torneos/{id}/parejas, POST /torneos/{id}/parejas, PUT /parejas/{id}/jugadores/{jugadorId}/pago.

> 1. El dueño abre el panel del torneo y ve cada pareja, si está confirmada y quién pagó.  
> 2. Marca quién pagó.  
> 3. Si hace falta, carga una pareja a mano, con jugadores de su listado o nuevos.

**Otros casos:**

> * El cupo está completo: la pareja cargada a mano queda anotada, al final de la lista.  
> * La pareja no cumple las reglas: no se carga y el sistema explica el motivo.

**Resultado:** la pareja cargada a mano queda confirmada.

### **CU-10 Dar de baja o reemplazar una pareja**

**Actor:** dueño. **Requisitos:** RF-17, RF-18.  
**Operaciones:** DELETE /parejas/{id}, POST /parejas/{id}/reemplazo.

> 1. El dueño elige la pareja que no va a jugar.  
> 2. Si no jugó ningún partido, puede poner otra en su lugar. La nueva toma su zona y sus partidos.  
> 3. Si no hay reemplazo, la da de baja.

**Otros casos:**

> * El torneo no empezó: el lugar se libera y, si ya había fixture, el dueño lo vuelve a armar.  
> * El torneo ya empezó: la pareja pierde por W.O. los partidos que le quedan.

**Resultado:** el torneo sigue con las parejas actualizadas.

### **CU-11 Cerrar la inscripción**

**Actor:** dueño o sistema. **Requisitos:** RF-31, RF-35.  
**Operaciones:** POST /torneos/{id}/cerrar-inscripcion, POST /torneos/{id}/abrir-inscripcion.

> 1. Llega la fecha de cierre, o el dueño cierra antes.  
> 2. El dueño termina de confirmar a las parejas que faltan. Las que quedan sin confirmar no juegan.

**Otros casos:**

> * Quedan menos de 3 parejas confirmadas: el dueño reabre la inscripción con otra fecha o cancela el torneo.

**Resultado:** el link ya no acepta inscripciones y el dueño puede armar el fixture.

## **4\. Jugar el torneo**

### **CU-12 Armar y ajustar el fixture**

**Actor:** dueño. **Requisitos:** RF-23, RF-24, RF-32, RF-33, RF-34, RF-37, RF-39.  
**Operaciones:** POST /torneos/{id}/fixture, GET /torneos/{id}/fixture, POST /torneos/{id}/fixture/intercambio, PATCH /partidos/{id}, POST /torneos/{id}/iniciar.  
**Antes de empezar:** la inscripción está cerrada y hay al menos 3 parejas confirmadas, en este torneo y en los que comparten canchas con él los mismos días.

> 1. El dueño pide armar el fixture.  
> 2. El sistema genera las zonas, la llave y los horarios. Si hay otros torneos en las mismas canchas, los programa juntos.  
> 3. El dueño revisa, mueve partidos o intercambia parejas de zona.  
> 4. Cuando está conforme, inicia el torneo.

**Otros casos:**

> * Hay partidos superpuestos, turnos que no alcanzan, partidos que no quedaron seguidos o finales fuera de la sede principal: el sistema avisa y permite seguir.  
> * El torneo ya empezó: se pueden mover partidos, pero no cambiar parejas de zona.  
> * Otro torneo que comparte canchas tiene la inscripción abierta: el sistema indica cuál hay que cerrar.  
> * Cambiaron las parejas confirmadas después de armarlo: hay que volver a armarlo para poder iniciar.

**Resultado:** el torneo queda en juego y el público ve las zonas y los horarios.  
![][image5]

### **CU-13 Cargar y corregir resultados**

**Actor:** dueño. **Requisitos:** RF-25, RF-26, RF-38.  
**Operaciones:** PUT /partidos/{id}/resultado, GET /agenda.  
**Antes de empezar:** el torneo está en juego.

> 1. El dueño elige un partido, desde el torneo o desde la agenda del complejo, y carga los sets, un W.O. o un abandono.  
> 2. El sistema actualiza las posiciones.  
> 3. Al terminar cada zona, ubica a su 1ro y su 2do en la llave. Al terminar todas, ubica a los mejores terceros.

**Otros casos:**

> * Los sets no forman un resultado válido: el sistema indica cuál revisar.  
> * Una corrección cambia quién avanza y hay resultados posteriores: el sistema muestra cuáles se borrarían y pide confirmación.

**Resultado:** el público ve el resultado en unos 30 segundos.  
![][image6]

### **CU-14 Finalizar el torneo**

**Actor:** dueño. **Requisitos:** RF-03, RF-26, RF-35.  
**Operaciones:** POST /torneos/{id}/finalizar.  
**Antes de empezar:** están cargados todos los resultados.

> 1. El dueño revisa el resultado de la final.  
> 2. Confirma el cierre del torneo.  
> 3. El sistema suma los puntos al ranking del circuito.

**Otros casos:**

> * Falta algún resultado: el sistema no permite cerrar el torneo.

**Resultado:** el torneo queda finalizado y sus resultados ya no se pueden corregir.

### **CU-15 Cancelar un torneo**

**Actor:** dueño. **Requisitos:** RF-35.  
**Operaciones:** POST /torneos/{id}/cancelar.  
**Antes de empezar:** el torneo no está finalizado.

> 1. El dueño pide cancelar y confirma.  
> 2. Les avisa a las parejas. La lista de inscriptos sigue disponible, con los teléfonos.

**Resultado:** el torneo queda cancelado y nadie suma puntos.

## **5\. Consultar y administrar**

### **CU-16 Consultar torneos y rankings**

**Actor:** visitante. **Requisitos:** RF-27, RF-28, RF-41, RF-42.  
**Operaciones:** GET /publico/circuitos/{slug}, GET /publico/circuitos/{slug}/ranking, GET /publico/torneos/{codigo}.

> 1. El visitante abre la página del circuito, sin cuenta.  
> 2. Elige un torneo y ve las zonas, los resultados y la llave.  
> 3. Abre el ranking anual del circuito y elige el año.

**Otros casos:**

> * La llave todavía no tiene parejas: se ven los horarios reservados.

**Resultado:** de los jugadores solo se ven el nombre y el apellido.

### **CU-17 Suspender o reactivar a un dueño**

**Actor:** administrador general. **Requisitos:** RF-29.  
**Operaciones:** GET /admin/duenos, PUT /admin/duenos/{id}/suspension.

> 1. El administrador ve la lista de dueños y elige una cuenta.  
> 2. La suspende o la reactiva.

**Otros casos:**

> * Al suspenderla, se cierran sus inscripciones abiertas. Sus torneos y rankings siguen visibles.

**Resultado:** el dueño suspendido queda afuera en 15 minutos como máximo.

### **CU-18 Consultar el ranking de sus circuitos**

**Actor:** dueño. **Requisitos:** RF-40, RF-41, RF-42.  
**Operaciones:** GET /circuitos, GET /circuitos/{id}/ranking, GET /circuitos/{id}/ranking/{jugadorId}.

> 1. El dueño abre Ranking desde el menú lateral.  
> 2. Elige el año. Ve sus circuitos agrupados por tipo: femenino, masculino y mixto.  
> 3. Ve los puntos de cada jugador, con la marca de ascenso o descenso en rojo.  
> 4. Abre un jugador y ve los torneos de ese circuito y año en los que sumó, con sus puntos.

**Otros casos:**

> * El circuito no tiene torneos finalizados en el año: su ranking aparece vacío.

**Resultado:** el dueño ve el ranking de cada circuito del año elegido.

[image1]: img/casos-de-uso-image1.png
[image2]: img/casos-de-uso-image2.png
[image3]: img/casos-de-uso-image3.png
[image4]: img/casos-de-uso-image4.png
[image5]: img/casos-de-uso-image5.png
[image6]: img/casos-de-uso-image6.png