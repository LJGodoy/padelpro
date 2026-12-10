# **PRD: Sistema de gestión de circuitos de pádel**

Documento de visión y requerimientos. Se apoya en el documento "Relevamiento v2 \- Sistema de circuitos de pádel", que es la fuente de los requisitos (RF, RNF) y de las reglas (RN y reglas de competencia). Los identificadores se mantienen iguales para poder rastrearlos en los documentos siguientes.

## **1\. Visión**

Es un sistema web para dueños de circuitos de pádel. Les permite crear circuitos por categoría, organizar torneos (por lo general mensuales), abrir inscripciones públicas, armar el fixture por zonas y llave eliminatoria, cargar resultados y llevar un ranking anual por circuito y por jugador. El público consulta torneos y rankings sin registrarse.  
**Problema que resuelve.** El dueño de un circuito tiene que juntar inscripciones, controlar que cada pareja cumpla las reglas de categoría, repartir las parejas en zonas, programar los partidos en las canchas disponibles, registrar resultados y sostener un ranking anual. El sistema reúne esas tareas en un solo lugar y aplica las reglas de categoría y de competencia de forma automática. Los jugadores se inscriben desde un link público, sin cuenta, y los visitantes consultan zonas, llaves y rankings.  
**Principios de producto.**

> * Los accesos serán mayormente desde el celular, por eso la vista móvil tiene prioridad sobre la de escritorio (RNF-02).  
> * Inscribirse y consultar no requieren cuenta (RNF-04).  
> * Las reglas de categoría y de competencia están definidas en el relevamiento, que sigue siendo su fuente.

## **2\. Usuarios**

### **Dueño del circuito (organizador)**

Usuario registrado. Tiene uno o más circuitos. Necesita:

> * Registrarse e ingresar a su cuenta.  
> * Crear circuitos, con su tipo (femenino, masculino o mixto) y su categoría pura o suma.  
> * Dar de alta complejos y canchas.  
> * Crear torneos, definir cupo, días y franjas de juego, y abrir y cerrar la inscripción.  
> * Compartir el link público de inscripción.  
> * Ver las parejas en orden de inscripción, marcar cuáles confirmaron y quién pagó, e inscribir o quitar parejas.  
> * Mantener su listado de jugadores y corregir categorías.  
> * Generar y ajustar el fixture, y cargar resultados.  
> * Consultar los rankings de sus circuitos desde el menú lateral.

### **Jugador**

No necesita cuenta. Necesita:

> * Inscribirse en pareja desde el link público.  
> * Identificarse con su DNI si ya jugó antes, o cargar sus datos si es nuevo.  
> * Saber que quedó anotado y que el organizador lo va a contactar.

### **Visitante**

Cualquier persona, sin cuenta. Necesita consultar los torneos (zonas con sus resultados y llave) y el ranking anual por jugador de cada circuito.

### **Administrador general**

Gestiona las cuentas de los dueños y puede suspenderlas. No interviene en las categorías de los jugadores.

## **3\. Alcance**

### **Dentro del alcance**

Todos los requisitos funcionales, en una sola versión. Incluye:

> * Registro e ingreso del dueño, circuitos, complejos y canchas (RF-01 a RF-05), y administración de cuentas de dueños (RF-29).  
> * Torneos, estados, cupo, fechas de cierre, link público y banner (RF-06 a RF-09, RF-31, RF-35, RF-36).  
> * Inscripción pública con validación de reglas, confirmación a cargo del dueño y lista de espera (RF-10 a RF-16, RF-30).  
> * Gestión de inscriptos, pagos y listado de jugadores (RF-17 a RF-22).  
> * Fixture, programación de partidos, aviso de turnos insuficientes y ajustes manuales por el dueño (RF-23, RF-24, RF-32 a RF-34, RF-37 a RF-39).  
> * Carga de resultados, cálculo de posiciones, avance en la llave y ranking (RF-25, RF-26).  
> * Consulta pública de torneos y rankings (RF-27, RF-28), y ranking del dueño (RF-40 a RF-42).  
> * Los cuatro requisitos no funcionales (RNF-01 a RNF-04) y las reglas RN-01 a RN-16.

### **Fuera de alcance**

> * Las reglas del reglamento que el relevamiento declara como no aplicables (sección 7.6): requisitos de sedes, afiliación a APA, certificado de aptitud física, pases entre instituciones, colegio de fiscales, categorías de menores y veteranos, copa conjunto e indumentaria.  
> * Registro de montos de pago. El sistema solo guarda si el jugador pagó o no (RF-20).  
> * Partido por el tercer puesto. La llave es de eliminación simple.  
> * Intervención del administrador general en las categorías de los jugadores.

## **4\. Requerimientos por módulo**

Cada requisito indica sus criterios de aceptación. Donde un criterio depende de una regla, se cita la regla y no se la repite.

### **4.1 Cuenta y circuitos**

**RF-01.** El dueño se registra e ingresa a su cuenta.

> * Una persona puede registrarse como dueño sin intervención de nadie más.  
> * Con sus credenciales, el dueño ingresa y ve solo sus propios circuitos, complejos, torneos y jugadores.  
> * Sin sesión iniciada, las pantallas de gestión no son accesibles.

**RF-02.** El dueño crea uno o más circuitos. Cada circuito define su tipo (femenino, masculino o mixto) y su categoría: pura (8va a 1ra) o suma.

> * El dueño puede crear más de un circuito.  
> * Al crear un circuito debe elegir el tipo (femenino, masculino o mixto), la categoría pura o suma, y el valor: una categoría de 8va a 1ra, o un valor de suma (por ejemplo, 9).  
> * No se puede guardar un circuito sin tipo, sin categoría o sin valor.  
> * El tipo no se puede cambiar después de crear el circuito, y sus torneos son siempre de ese tipo.  
> * El tipo, la categoría y el valor quedan visibles en el circuito.

**RF-03.** Cada circuito lleva un ranking anual.

> * Todo circuito nuevo tiene su ranking, inicialmente vacío.  
> * Los puntos de un torneo suman solo en el ranking de su circuito (RN-14).

**RF-29.** Los dueños se registran solos. El administrador general gestiona sus cuentas y puede suspenderlas.

> * El registro del dueño no requiere aprobación previa.  
> * El administrador general ve la lista de cuentas de dueños.  
> * El administrador general puede suspender una cuenta, y el dueño suspendido no puede ingresar.  
> * El administrador general no tiene acceso a editar la categoría de ningún jugador.

### **4.2 Complejos y canchas**

**RF-04.** El dueño da de alta los complejos donde se juega el circuito.

> * El dueño crea un complejo con nombre y dirección.  
> * Un dueño ve solo sus complejos.

**RF-05.** Cada complejo puede tener muchas canchas, que el dueño da de alta.

> * El dueño agrega a un complejo una o más canchas, cada una con nombre o número.  
> * Las canchas de un complejo se listan dentro de ese complejo.

### **4.3 Torneos**

**RF-06.** El dueño crea torneos dentro de un circuito. El torneo toma el tipo del circuito.

> * El torneo se crea dentro de un circuito del dueño.  
> * El torneo es del mismo tipo que su circuito, y no se elige al crearlo (RF-02).

**RF-07.** Al crear el torneo se elige su sede principal, y se pueden sumar otros complejos. Por defecto quedan seleccionadas todas las canchas de los complejos elegidos, y el dueño puede elegir solo algunas.

> * Al elegir un complejo, todas sus canchas aparecen seleccionadas.  
> * El dueño puede desmarcar canchas y el torneo queda solo con las marcadas.  
> * No se puede guardar un torneo sin al menos una cancha seleccionada en la sede principal.  
> * La programación (RF-24) usa solo las canchas seleccionadas.

**RF-08.** Cada torneo tiene una cantidad máxima de parejas.

> * El cupo máximo se define al crear el torneo, entre 3 y 64 parejas.  
> * El cupo cuenta las parejas confirmadas. Las demás quedan en la lista, en orden de inscripción (RF-30).

**RF-09.** El dueño abre la inscripción del torneo y el sistema le genera un link público para compartir en redes sociales.

> * Al abrir la inscripción, el torneo pasa al estado "inscripción abierta" (RF-35).  
> * El sistema muestra un link único para ese torneo.  
> * Quien abre el link sin cuenta ve el formulario de inscripción de ese torneo.  
> * El link se puede copiar desde el celular.

**RF-35.** Los estados de un torneo son borrador, inscripción abierta, inscripción cerrada, en juego, finalizado y cancelado.

> * Todo torneo tiene siempre exactamente uno de esos seis estados, visible para el dueño.  
> * Un torneo nuevo está en borrador.  
> * La inscripción pública solo funciona con el torneo en inscripción abierta.  
> * Con el torneo en cualquier otro estado, el link público no permite inscribirse y lo informa.  
> * Los cambios de un estado a otro siguen la sección 9\.

**RF-36.** El dueño puede subir un banner al torneo, hecho por él, con la información que quiera mostrar. Se ve en la portada del torneo.

* El dueño elige una imagen de su celular o computadora, y la puede cambiar o quitar en cualquier momento.  
* El banner es opcional. Sin banner, la portada muestra un dibujo del sistema.  
* El banner se ve completo, sin recortes, y se puede ampliar.  
* La fecha, el lugar, la categoría y los lugares disponibles se muestran también como texto.

### **4.4 Inscripción pública**

**RF-10.** Cada inscripción es de una pareja (2 jugadores).

> * No se puede completar una inscripción con menos o con más de dos jugadores.  
> * Cada inscripción genera un registro de pareja asociado al torneo.

**RF-11.** Para cada jugador se muestran dos botones: "Ya jugué" y "Soy nuevo/a".

> * El formulario muestra los dos botones para el jugador 1 y para el jugador 2\.  
> * Cada jugador elige su camino de forma independiente.

**RF-12.** "Ya jugué" muestra un formulario donde se ingresa solo el DNI. El sistema busca al jugador en el listado del dueño del torneo. Si lo encuentra, muestra el nombre y la inicial del apellido para confirmar. Si no, ofrece pasar a "Soy nuevo/a".

> * El formulario pide únicamente el DNI.  
> * Si el DNI está en el listado del dueño del torneo, se muestra el nombre y la inicial del apellido, no el apellido completo.  
> * El jugador confirma que es esa persona para continuar.  
> * Si el DNI no está en el listado, se ofrece pasar a "Soy nuevo/a".  
> * La búsqueda no encuentra jugadores del listado de otro dueño (RN-12).

**RF-13.** "Soy nuevo/a" muestra un formulario con: nombre, apellido, DNI, sexo, categoría y teléfono.

> * El formulario tiene exactamente esos seis campos.  
> * Todos son obligatorios, y el sistema indica cuáles faltan.  
> * La categoría declarada se acepta al inscribirse (RN-11).  
> * Al completar la inscripción, el jugador queda en el listado del dueño del torneo (RF-21).

**RF-14.** Con los dos jugadores cargados se habilita el botón "Inscribirse".

> * El botón "Inscribirse" está deshabilitado hasta que ambos jugadores estén identificados o cargados.  
> * Con ambos completos, el botón se habilita.

**RF-15.** Al inscribirse, el sistema valida que cada jugador y la pareja cumplan las reglas de categoría del circuito y del tipo de torneo.

> * Se aplican las reglas RN-02 a RN-06 y RN-08 a RN-10, y RN-13, según el circuito y el tipo de torneo.  
> * Si la pareja no cumple, no se registra y el mensaje indica qué regla falla.  
> * Un jugador que ya integra otra pareja del mismo torneo no puede inscribirse de nuevo (RN-08).  
> * Si la pareja cumple, se registra.

**RF-16.** Registrada la pareja, queda anotada. El dueño contacta a cada una por su cuenta y, cuando le dicen que juegan, la marca como confirmada.

> * Al inscribirse, la pareja ve que quedó anotada y que el organizador la va a contactar.  
> * Una pareja sin confirmar no cuenta en el cupo.  
> * El dueño marca y desmarca la confirmación de cada pareja, hasta que empieza el torneo.  
> * No hay un plazo para confirmar. Las parejas que siguen sin confirmar al armar el fixture no juegan.

**RF-30.** Con el cupo completo, las demás parejas siguen en la lista, en orden de inscripción. Si se libera un lugar, el dueño contacta a la que sigue y la confirma.

> * Con el cupo completo se pueden seguir anotando parejas. La página les avisa que quedan en lista de espera.  
> * Con el cupo completo, el sistema no permite confirmar otra pareja y lo informa.  
> * Al liberarse un lugar, el dueño puede confirmar a cualquier pareja de la lista.

**RF-31.** El dueño define la fecha de cierre de la inscripción al crear el torneo y puede cerrarla antes.

> * La fecha de cierre se carga al crear el torneo.  
> * El dueño puede cerrar la inscripción manualmente antes de esa fecha.  
> * Una vez cerrada, el link público no permite nuevas inscripciones y el torneo pasa a "inscripción cerrada".

### **4.5 Gestión de inscriptos y pagos**

**RF-17.** El dueño puede inscribir parejas manualmente.

> * El dueño carga dos jugadores, existentes en su listado o nuevos, y la pareja queda inscripta en el torneo.  
> * La inscripción queda marcada con origen "carga manual".  
> * Los lugares de las parejas cargadas a mano cuentan en el cupo.

**RF-18.** El dueño puede eliminar parejas de un torneo.

> * El dueño elimina una pareja y deja de figurar en el torneo.  
> * El lugar liberado queda disponible en el cupo.

**RF-19.** El dueño consulta la lista de parejas de cada torneo.

> * La lista va de la primera a la última pareja en inscribirse.  
> * De cada pareja se ve si está confirmada y, de cada jugador, su teléfono y si pagó.

**RF-20.** Desde esa lista marca cuándo un jugador pagó la inscripción. Se registra solo si pagó o no pagó, sin montos.

> * El dueño marca y desmarca el pago de cada jugador por separado.  
> * El sistema guarda solo dos valores, pagó o no pagó, y no pide ni muestra montos.

### **4.6 Jugadores**

**RF-21.** Cada dueño tiene su propio listado de jugadores, identificados por DNI y compartidos entre todos sus circuitos.

> * Dentro del listado de un dueño no puede haber dos jugadores con el mismo DNI.  
> * El mismo jugador se reutiliza en todos los circuitos del dueño.  
> * El listado de un dueño no es visible para otro dueño.

**RF-22.** El dueño puede cambiar la categoría de un jugador de su listado (ascenso o descenso). El cambio no afecta a los circuitos de otros dueños.

> * El dueño modifica la categoría de un jugador de su listado.  
> * El nuevo valor rige para todos los circuitos de ese dueño (RN-12).  
> * El mismo DNI en el listado de otro dueño conserva su categoría.  
> * Cada cambio se guarda con categoría anterior, categoría nueva, fecha y quién lo hizo.

### **4.7 Fixture y programación**

**RF-23.** El sistema arma el fixture del torneo: zonas (A a P) y llave eliminatoria, según las reglas de la sección 7 del relevamiento.

> * Con N parejas confirmadas, el sistema genera las zonas y la llave que indica la tabla de la sección 7.1 del relevamiento.  
> * Las zonas se identifican con letras desde la A.  
> * La distribución de parejas en zonas sigue el orden de ranking en serpentina descrito en el relevamiento.  
> * Con menos de 3 parejas, el sistema informa que el torneo no se juega y no genera fixture.  
> * La llave es de eliminación simple y no incluye partido por el tercer puesto.

**RF-24.** Cada partido dura 90 minutos. Se programa un partido por cancha cada 90 minutos, usando solo las canchas seleccionadas para el torneo.

> * Cada partido tiene cancha y horario asignados.  
> * En una misma cancha no hay dos partidos superpuestos y los turnos se separan de a 90 minutos.  
> * Solo se usan las canchas seleccionadas en el torneo (RF-07).  
> * Solo se usan los días y franjas cargados en RF-32.

**RF-32.** Al crear el torneo, el dueño carga los días de juego y la franja horaria de cada uno. El sistema le avisa si los turnos no alcanzan para todos los partidos.

> * El dueño carga uno o más días, cada uno con su franja horaria.  
> * Si la cantidad de turnos disponibles es menor que la de partidos a jugar, el sistema muestra un aviso.  
> * El aviso indica que los turnos no alcanzan.

**RF-33.** Siempre que se pueda, los partidos de una pareja en un mismo día se programan seguidos, con un máximo de 15 minutos entre el final previsto de uno y el comienzo del otro.

> * Al programar, cuando una pareja tiene dos partidos el mismo día, el sistema los ubica con no más de 15 minutos entre el final previsto del primero y el comienzo del segundo.  
> * Cuando no es posible, el sistema programa igual y lo informa.

**RF-34.** El dueño puede mover horarios y canchas en cualquier momento, y cambiar parejas de zona antes de que empiece el torneo. El sistema le avisa si se superponen partidos.

> * El dueño cambia el horario o la cancha de cualquier partido.  
> * Con el torneo aún sin empezar, el dueño cambia una pareja de zona.  
> * Con el torneo en juego, el cambio de zona no está disponible.  
> * Si el cambio superpone dos partidos en la misma cancha, o dos partidos de un mismo jugador en el mismo horario, el sistema muestra un aviso, aunque sean de torneos distintos.

**RF-37.** Los torneos de un dueño que comparten canchas los mismos días se programan juntos. El sistema reparte las canchas entre todos y evita que un jugador inscripto en dos torneos tenga dos partidos a la misma hora.

> * Al armar los horarios, dos torneos no ocupan la misma cancha a la misma hora.  
> * Para armarlos tienen que estar cerradas las inscripciones de todos esos torneos. Si falta cerrar alguna, el sistema dice cuál.  
> * En las zonas, un jugador inscripto en dos torneos no tiene dos partidos a la misma hora. En la llave, el sistema avisa si eso pasa.  
> * Volver a armar un torneo puede cambiar los horarios de los otros, pero no sus zonas.  
> * El aviso de turnos insuficientes (RF-32) tiene en cuenta todos los torneos que comparten canchas.

**RF-38.** El dueño elige un complejo y un día, y ve los partidos de todos sus torneos en una sola lista, por horario y cancha. Desde ahí carga los resultados.

> * La lista va por horario y, a la misma hora, por cancha. Cada partido muestra su cancha y su torneo.  
> * Desde la lista se puede cargar el resultado de un partido, si su torneo está en juego.

**RF-39.** Todos los partidos de una zona se juegan en el mismo complejo. Los de la llave, en el que tenga lugar. Las semifinales y la final, en la sede principal.

> * Si las semifinales o la final no entran en la sede principal, van en otro complejo y el sistema avisa.  
> * Si un jugador cambia de complejo en el mismo día, le queda al menos un turno libre en el medio.  
> * En cada partido se ve en qué complejo se juega.

### **4.8 Resultados**

**RF-25.** Mientras se juega el torneo, el dueño carga el resultado de cada partido. Todos los partidos son al mejor de 3 sets.

> * El dueño carga el resultado de un partido set por set.  
> * El sistema rechaza resultados que no correspondan a un partido al mejor de 3 sets.  
> * Se pueden registrar un W.O. y un abandono, con el tratamiento de la sección 7.2 del relevamiento.

**RF-26.** Con los resultados, el sistema calcula la posición en cada zona, avanza a los clasificados en la llave y actualiza el ranking anual.

> * Las posiciones de cada zona se calculan con los puntos y el desempate de la sección 7.2 del relevamiento.  
> * Al terminar la zona, los clasificados aparecen en la llave, con los terceros y los bye según la sección 7.1.  
> * Al terminar el torneo, cada jugador suma en el ranking anual de su circuito los puntos de la instancia que alcanzó su pareja (sección 7.4).  
> * El ranking se ordena con el desempate de la sección 7.4.

### **4.9 Consulta pública**

**RF-27.** Los visitantes consultan los torneos: zonas (A a P) con sus resultados y la llave de eliminación.

> * Sin cuenta, el visitante ve las zonas con sus parejas, resultados y posiciones.  
> * Sin cuenta, el visitante ve la llave con los cruces y resultados cargados.  
> * La consulta funciona desde el celular (RNF-02).

**RF-28.** Los visitantes consultan el ranking anual por jugador de cada circuito.

> * Sin cuenta, el visitante ve el ranking anual de cada circuito, en su página pública.  
> * Cada fila muestra jugador y puntos del año.  
> * El visitante filtra el ranking solo por año, y puede ver los de años anteriores (RN-15).

### **4.10 Rankings**

**RF-40.** El dueño consulta los rankings de sus circuitos desde el menú lateral, en la pantalla Ranking.

> * La pantalla Ranking está en el menú lateral y muestra solo los circuitos del dueño.  
> * Los circuitos se agrupan por tipo: femenino, masculino y mixto.  
> * El ranking se filtra solo por año.

**RF-41.** En el ranking, el jugador cuya categoría cambió en el año se muestra en rojo, con "Ascendido a <categoría>" o "Descendido a <categoría>".

> * Se compara su categoría actual con la que tenía al terminar su primer torneo del año en ese circuito (RN-16).  
> * Si la categoría actual es más alta, dice "Ascendido a"; si es más baja, "Descendido a".  
> * Lo ven el dueño (RF-40) y el visitante (RF-28).  
> * Los jugadores que no cambiaron de categoría se muestran sin marca.

**RF-42.** Desde el ranking se puede ver, para cada jugador, los torneos de ese circuito y año en los que sumó, con los puntos de cada uno.

> * Lo pueden ver el dueño (RF-40) y el visitante (RF-28).  
> * El detalle muestra cada torneo con sus puntos y el total del año.

## **5\. Reglas de negocio**

Las reglas de negocio están en la sección 6 del relevamiento (RN-01 a RN-16) y las reglas de competencia en su sección 7 (zonas, clasificación, puntos, desempate, formato de partido y puntaje del ranking). El relevamiento es la fuente: si hay diferencias, vale lo que dice el relevamiento. La tabla indica dónde se usa cada regla.

| Regla | Tema | Requisitos que la usan |
| :---- | :---- | :---- |
| RN-01 | Orden de las categorías | RF-02, RF-13, RF-15, RF-41 |
| RN-02 | Circuito de categoría pura o suma | RF-02, RF-15 |
| RN-03 | Elegibilidad en categoría suma | RF-15 |
| RN-04 | Tipos de circuito y de torneo | RF-02, RF-06, RF-15 |
| RN-05 | Hándicap de mujeres en torneos masculinos de categoría pura | RF-15 |
| RN-06 | Sin hándicap en torneos de suma | RF-15 |
| RN-07 | Ranking por circuito y por jugador | RF-03, RF-26, RF-28, RF-40, RF-42 |
| RN-08 | Un jugador en una sola pareja por torneo | RF-15, RF-17 |
| RN-09 | Jugadores de categoría más baja en circuitos de categoría pura | RF-15 |
| RN-10 | Parejas mixtas | RF-15 |
| RN-11 | Categoría declarada por jugador nuevo | RF-13, RF-22 |
| RN-12 | Categoría propia de cada dueño | RF-12, RF-21, RF-22 |
| RN-13 | Un hombre no juega torneos femeninos | RF-15 |
| RN-14 | Puntos solo en el ranking de su circuito | RF-03, RF-26 |
| RN-15 | Reinicio de rankings el 1 de enero | RF-28, RF-40 |
| RN-16 | Ascensos y descensos en el ranking | RF-41 |

Para el fixture, la clasificación, los puntos y el ranking, los criterios de RF-23, RF-25 y RF-26 remiten a la sección 7 del relevamiento.

## **6\. Requerimientos no funcionales**

**RNF-01 Plataforma web.**

> * Todas las funciones, de dueño, jugador, visitante y administrador general, se usan desde un navegador web.  
> * No hace falta instalar nada para ninguna de ellas.

**RNF-02 Mobile first.**

> * Los recorridos de la sección 7 de este documento se pueden completar de punta a punta desde un celular.  
> * En pantalla de celular no hay que desplazarse en sentido horizontal para leer formularios, zonas, llave y rankings.  
> * Cuando el diseño de escritorio y el móvil entran en conflicto, se resuelve a favor del móvil.

**RNF-03 Avisos a los jugadores.**

> * El sistema no envía mails ni mensajes a los jugadores. El dueño los contacta con los teléfonos de la lista (RF-19).  
> * El único mail que envía el sistema es para el dueño que olvidó su contraseña.

**RNF-04 Acceso público.**

> * Con el torneo en inscripción abierta, un jugador completa la inscripción (RF-10 a RF-16) sin crear cuenta ni iniciar sesión.  
> * Un visitante consulta torneos (RF-27) y rankings (RF-28) sin crear cuenta ni iniciar sesión.  
> * Las funciones de gestión siguen exigiendo cuenta.

## **7\. Recorridos principales**

### **7.1 Crear y abrir un torneo**

> 1. El dueño ingresa a su cuenta.  
> 2. Elige un circuito, o lo crea indicando su tipo (femenino, masculino o mixto) y su categoría pura o suma.  
> 3. Si hace falta, da de alta el complejo y sus canchas.  
> 4. Crea el torneo, que toma el tipo del circuito.  
> 5. Elige la sede principal y, si quiere, otros complejos. Quedan marcadas todas sus canchas y puede desmarcar algunas.  
> 6. Carga el cupo máximo de parejas y la fecha de cierre de la inscripción.  
> 7. Carga los días de juego y la franja horaria de cada uno. Si los turnos no alcanzan, el sistema avisa.  
> 8. Abre la inscripción. El torneo pasa a "inscripción abierta" y el sistema muestra el link público.  
> 9. El dueño copia el link y lo comparte en redes sociales.

### **7.2 Inscribir una pareja**

> 1. El jugador abre el link público desde su celular.  
> 2. Para cada uno de los dos jugadores elige "Ya jugué" o "Soy nuevo/a".  
> 3. Con "Ya jugué", ingresa el DNI, ve el nombre y la inicial del apellido y confirma. Si no lo encuentra, pasa a "Soy nuevo/a".  
> 4. Con "Soy nuevo/a", completa nombre, apellido, DNI, sexo, categoría y teléfono.  
> 5. Con los dos jugadores cargados, toca "Inscribirse".  
> 6. El sistema valida las reglas de categoría. Si no se cumplen, informa el motivo y la pareja no se registra.  
> 7. Si se cumplen, la pareja se registra, todavía sin lugar.  
> 8. El dueño contacta a la pareja por su cuenta y, si juega, la marca como confirmada.  
> 9. La pareja confirmada ocupa un lugar. Con el cupo completo, las demás quedan en lista de espera.

### **7.3 Armar el fixture**

> 1. El dueño revisa la lista de parejas del torneo y marca los pagos.  
> 2. Cierra la inscripción, o espera la fecha de cierre. Si otros torneos comparten canchas los mismos días, también tienen que estar cerrados.  
> 3. Si hace falta, agrega parejas a mano o elimina parejas.  
> 4. Pide al sistema que arme el fixture.  
> 5. El sistema genera las zonas, la llave y la programación en las canchas y franjas elegidas.  
> 6. El dueño revisa los horarios, y mueve partidos o cambia parejas de zona antes de que empiece el torneo. El sistema avisa si hay superposiciones.  
> 7. El torneo pasa a "en juego".

### **7.4 Cargar resultados**

> 1. El dueño abre el torneo en juego.  
> 2. Elige un partido y carga el resultado set por set, o registra un W.O. o un abandono.  
> 3. El sistema actualiza las posiciones de la zona.  
> 4. Al completarse las zonas, el sistema ubica a los clasificados en la llave.  
> 5. El dueño sigue cargando resultados de la llave hasta definir al campeón.  
> 6. Confirma el cierre. El torneo pasa a "finalizado" y el sistema actualiza el ranking anual del circuito.

### **7.5 Consultar desde el celular**

> 1. El visitante abre el link del torneo o del circuito en su celular, sin crear cuenta.  
> 2. Ve las zonas con sus resultados y posiciones.  
> 3. Ve la llave de eliminación.  
> 4. Abre el ranking anual del circuito y elige el año.  
> 5. Ve los puntos de cada jugador, con las marcas de ascenso o descenso, y abre el detalle de los torneos en los que sumó.

## **8\. Riesgos y supuestos**

### **Riesgos que se desprenden del relevamiento**

> * Datos personales: el sistema guarda DNI y teléfono de los jugadores, y la búsqueda por DNI es pública. Quien conozca un DNI puede ver nombre e inicial del apellido de esa persona.  
> * Un jugador nuevo declara su propia categoría y sexo, y se aceptan al inscribirse (RN-11). Puede declarar mal, y el dueño lo corrige después.  
> * Las reglas de categoría (pura, suma, hándicap, mixto) tienen varias combinaciones. Un error en la validación deja pasar o rechaza parejas por error.  
> * Los turnos pueden no alcanzar para todos los partidos (RF-32). Con zonas, llave y partidos que dependen de resultados previos, la programación completa puede no estar definida desde el inicio.  
> * El sistema no avisa a los jugadores. Si el dueño no contacta a una pareja, esa pareja no sabe si juega.  
> * Las reglas del reglamento APA se adaptaron (zonas de 4, 90 minutos, 100 puntos por quedar eliminado en la zona). El reglamento fija mínimos de descanso y de separación entre partidos que el sistema no aplica.

### **Supuestos**

> * El dueño contacta a las parejas por teléfono o por mensaje.  
> * Los dueños pueden operar el sistema desde un celular.  
> * Un torneo pertenece a un solo circuito y se puede jugar en varios complejos del mismo dueño.  
> * La categoría de un jugador la define cada dueño, y un mismo DNI puede tener categorías distintas con dueños distintos (RN-12).  
> * Las reglas del reglamento APA indicadas en el relevamiento son las que el sistema aplica, con las adaptaciones que el propio relevamiento señala.

## **9\. Definiciones complementarias**

El relevamiento no define estos casos. Se resuelven así:

### **Torneo y fixture**

> * **Estados:** el dueño abre la inscripción, que se cierra en la fecha cargada o cuando él lo decide. Después arma el fixture e inicia el torneo. Cargada la final, el dueño confirma el cierre y el torneo finaliza.  
> * **Cancelación:** el dueño puede cancelar un torneo en cualquier momento antes de que finalice. El dueño les avisa a los inscriptos y nadie suma puntos.  
> * **Menos de 3 parejas al cierre:** el dueño reabre la inscripción con otra fecha o cancela el torneo.  
> * **Horarios de la llave:** se reservan al armar el fixture. El 1ro y el 2do de cada zona aparecen en la llave apenas termina su zona; los mejores terceros, cuando terminan todas.  
> * **Baja de una pareja:** si la pareja todavía no jugó ningún partido, el dueño puede poner otra en su lugar. Si ya jugó, pierde por W.O. todo lo que le resta del torneo. Si no jugó y no hay reemplazo, el dueño vuelve a armar el fixture o, con el torneo empezado, sus partidos se cargan como W.O.  
> * **Corrección de resultados:** el dueño puede corregir cualquier resultado hasta que confirma el cierre del torneo, incluida la final. El sistema recalcula las posiciones. Si cambia quién clasifica o avanza, se borran los resultados posteriores afectados.  
> * **Ranking:** se actualiza cuando el torneo finaliza. No suma puntos la pareja descalificada en la zona ni la que no jugó ningún partido.

### **Inscripción y jugadores**

> * **Parejas cargadas por el dueño:** quedan confirmadas si hay cupo. Si no, quedan anotadas al final de la lista.  
> * **"Soy nuevo/a" con un DNI que ya está en el listado:** el sistema lo avisa y ofrece seguir con "Ya jugué". Los datos guardados no se modifican.  
> * **Cambio de categoría:** el jugador conserva los puntos que ya ganó y las inscripciones que ya tenía.  
> * **Lista de espera:** las parejas sin confirmar siguen en la lista después del cierre, y el dueño las puede confirmar hasta que empieza el torneo.  
> * **Datos personales:** el formulario de inscripción muestra un aviso sobre el uso de los datos, sin casilla de aceptación.

### **Consulta pública y cuentas**

> * **Página del circuito:** cada circuito tiene una página pública con sus torneos y rankings. Los torneos en borrador no se muestran.  
> * **Datos visibles:** de cada jugador se muestran solo nombre y apellido. Nunca DNI ni teléfono.  
> * **Contraseña:** el dueño puede recuperarla por mail.  
> * **Administrador general:** su cuenta se crea al instalar el sistema. Desde su pantalla gestiona y suspende las cuentas de los dueños.  
> * **Cuenta suspendida:** el dueño no puede ingresar y sus inscripciones abiertas se cierran. Los torneos y rankings siguen visibles.

### **Circuitos y rankings**

> * **Tipo fijo:** el tipo de un circuito se elige al crearlo y no cambia. Todos sus torneos son de ese tipo.  
> * **Un ranking por circuito:** los puntos de cada torneo suman en el ranking anual de su circuito. El ranking del año se consulta sin separar por tipo.  
> * **Migración de circuitos existentes:** un circuito con torneos de varios tipos se separa en un circuito por tipo. El original queda con el tipo de la mayoría de sus torneos y conserva nombre y dirección pública. Los nuevos agregan el tipo al nombre y a la dirección (por ejemplo, "norte-6ta-mixto"), y se llevan sus torneos con sus puntos. Un circuito sin torneos queda como masculino.