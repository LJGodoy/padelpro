# **Relevamiento: Sistema de gestión de circuitos de pádel**

Este documento ordena el relevamiento original del sistema. Es la base para generar la documentación funcional y técnica y, a partir de ella, el SDD para el desarrollo. Los requisitos tienen un identificador (RF, RNF, RN) para poder rastrearlos en los documentos siguientes.

## **1\. Objetivo y alcance**

Sistema web dirigido a dueños de circuitos de pádel. Permite crear circuitos por categoría, organizar torneos (por lo general mensuales), abrir inscripciones públicas, armar el fixture por zonas y llave eliminatoria, cargar resultados y llevar un ranking anual por circuito y por jugador. El público puede consultar torneos y rankings sin registrarse.

## **2\. Actores**

> * **Dueño del circuito (organizador):** usuario registrado. Tiene uno o más circuitos, carga complejos y canchas, crea torneos, gestiona inscripciones, pagos, jugadores y resultados.  
> * **Jugador:** no necesita cuenta. Se inscribe en pareja desde el link público y le confirma al organizador que va a jugar.  
> * **Visitante:** cualquier persona que consulta torneos (zonas, llave) y el ranking anual.  
> * **Administrador general:** gestiona las cuentas de los dueños. No interviene en las categorías de los jugadores.

## **3\. Glosario**

> * **Circuito:** agrupa los torneos de un dueño para un tipo (femenino, masculino o mixto) y una categoría. Tiene un ranking anual.  
> * **Categoría pura:** una categoría única, de 8va (la más baja) a 1ra (la más alta).  
> * **Categoría suma:** la categoría se define por la suma de las categorías de los dos jugadores. Ejemplo: en un torneo suma 9 puede jugar una pareja 4ta \+ 5ta o 6ta \+ 3ra.  
> * **Complejo:** lugar físico donde se juega. Tiene una o más canchas.  
> * **Torneo:** competencia de un circuito. Es del tipo del circuito: femenino, masculino o mixto.  
> * **Pareja:** dos jugadores inscriptos juntos en un torneo.  
> * **Zona (grupo):** grupo de parejas de la fase clasificatoria, identificado con letras de la A a la P.  
> * **Llave:** cuadro de eliminación directa posterior a las zonas.  
> * **Ranking anual:** puntaje acumulado por jugador dentro de un circuito durante el año.

## **4\. Requisitos no funcionales**

> * **RNF-01 Plataforma web:** el sistema es una aplicación web.  
> * **RNF-02 Mobile first:** la mayoría de los accesos serán desde el celular. La vista móvil tiene que ser clara y prolija sin perder la estética; es prioritaria sobre la vista de escritorio.  
> * **RNF-03 Avisos a los jugadores:** el sistema no les envía mails ni mensajes. El dueño los contacta por su cuenta.  
> * **RNF-04 Acceso público:** la inscripción y la consulta de torneos y rankings no requieren cuenta.

## **5\. Requisitos funcionales**

### **5.1 Cuenta y circuitos**

> * **RF-01:** el dueño se registra e ingresa a su cuenta.  
> * **RF-02:** el dueño crea uno o más circuitos. Cada circuito define su tipo (femenino, masculino o mixto) y su categoría: pura (8va a 1ra) o suma (por ejemplo, suma 9).  
> * **RF-03:** cada circuito lleva un ranking anual.  
> * **RF-29:** los dueños se registran solos. El administrador general gestiona sus cuentas y puede suspenderlas.

### **5.2 Complejos y canchas**

> * **RF-04:** el dueño da de alta los complejos donde se juega el circuito.  
> * **RF-05:** cada complejo puede tener muchas canchas, que el dueño da de alta.

### **5.3 Torneos**

> * **RF-06:** el dueño crea torneos dentro de un circuito. El torneo toma el tipo del circuito.  
> * **RF-07:** al crear el torneo se elige su sede principal, y se pueden sumar otros complejos. Por defecto quedan seleccionadas todas las canchas de los complejos elegidos, y el dueño puede elegir solo algunas.  
> * **RF-08:** cada torneo tiene una cantidad máxima de parejas, de hasta 64\.  
> * **RF-09:** el dueño abre la inscripción del torneo y el sistema le genera un link público para compartir en redes sociales.  
> * **RF-35:** los estados de un torneo son borrador, inscripción abierta, inscripción cerrada, en juego, finalizado y cancelado.  
> * **RF-36:** el dueño puede subir un banner al torneo, hecho por él, con la información que quiera mostrar: fechas, categoría, premios, precio de la inscripción. Se ve en la portada del torneo.

### **5.4 Inscripción pública**

> * **RF-10:** cada inscripción es de una pareja (2 jugadores).  
> * **RF-11:** para cada jugador se muestran dos botones: "Ya jugué" y "Soy nuevo/a".  
> * **RF-12:** "Ya jugué" muestra un formulario donde se ingresa solo el DNI; el sistema busca al jugador en el listado del dueño del torneo. Si lo encuentra, muestra el nombre y la inicial del apellido para confirmar. Si no, ofrece pasar a "Soy nuevo/a".  
> * **RF-13:** "Soy nuevo/a" muestra un formulario con: nombre, apellido, DNI, sexo, categoría y teléfono.  
> * **RF-14:** con los dos jugadores cargados se habilita el botón "Inscribirse".  
> * **RF-15:** al inscribirse, el sistema valida que cada jugador y la pareja cumplan las reglas de categoría del circuito y del tipo de torneo (ver sección 6).  
> * **RF-16:** registrada la pareja, queda anotada. El dueño contacta a cada una por su cuenta y, cuando le dicen que juegan, la marca como confirmada. La pareja confirmada ocupa un lugar.  
> * **RF-30:** con el cupo completo, las demás parejas siguen en la lista, en orden de inscripción. Si se libera un lugar, el dueño contacta a la que sigue y la confirma.  
> * **RF-31:** el dueño define la fecha de cierre de la inscripción al crear el torneo y puede cerrarla antes.

### **5.5 Gestión de inscriptos y pagos**

> * **RF-17:** el dueño puede inscribir parejas manualmente.  
> * **RF-18:** el dueño puede eliminar parejas de un torneo.  
> * **RF-19:** el dueño consulta la lista de parejas de cada torneo, de la primera a la última en inscribirse, con el teléfono de cada jugador.  
> * **RF-20:** desde esa lista marca cuándo un jugador pagó la inscripción. Se registra solo si pagó o no pagó, sin montos.

### **5.6 Jugadores**

> * **RF-21:** cada dueño tiene su propio listado de jugadores, identificados por DNI y compartidos entre todos sus circuitos.  
> * **RF-22:** el dueño puede cambiar la categoría de un jugador de su listado (ascenso o descenso). El cambio no afecta a los circuitos de otros dueños.

### **5.7 Fixture y programación**

> * **RF-23:** el sistema arma el fixture del torneo: zonas (A a P) y llave eliminatoria, según las reglas de la sección 7\.  
> * **RF-24:** cada partido dura 90 minutos. Se programa un partido por cancha cada 90 minutos, usando solo las canchas seleccionadas para el torneo.  
> * **RF-32:** al crear el torneo, el dueño carga los días de juego y la franja horaria de cada uno. El sistema le avisa si los turnos no alcanzan para todos los partidos.  
> * **RF-33:** siempre que se pueda, los partidos de una pareja en un mismo día se programan seguidos, con un máximo de 15 minutos entre el final previsto de uno y el comienzo del otro.  
> * **RF-34:** el dueño puede mover horarios y canchas en cualquier momento, y cambiar parejas de zona antes de que empiece el torneo. El sistema le avisa si se superponen partidos.  
> * **RF-37:** los torneos de un dueño que comparten canchas los mismos días se programan juntos. El sistema reparte las canchas entre todos y evita que un jugador inscripto en dos torneos tenga dos partidos a la misma hora.  
> * **RF-38:** el dueño elige un complejo y un día, y ve los partidos de todos sus torneos en una sola lista, por horario y cancha. Desde ahí carga los resultados.  
> * **RF-39:** todos los partidos de una zona se juegan en el mismo complejo. Los de la llave, en el que tenga lugar. Las semifinales y la final, en la sede principal. Si un jugador cambia de complejo en el mismo día, le queda al menos un turno libre en el medio.

### **5.8 Resultados**

> * **RF-25:** mientras se juega el torneo, el dueño carga el resultado de cada partido. Todos los partidos son al mejor de 3 sets.  
> * **RF-26:** con los resultados, el sistema calcula la posición en cada zona, avanza a los clasificados en la llave y actualiza el ranking anual.

### **5.9 Consulta pública**

> * **RF-27:** los visitantes consultan los torneos: zonas (A a P) con sus resultados y la llave de eliminación.  
> * **RF-28:** los visitantes consultan el ranking anual por jugador de cada circuito.

### **5.10 Rankings**

> * **RF-40:** el dueño consulta los rankings de sus circuitos desde el menú lateral (pantalla Ranking), agrupados por tipo y filtrados por año.  
> * **RF-41:** en el ranking, un jugador cuya categoría cambió en el año se muestra en rojo, con "Ascendido a <categoría>" o "Descendido a <categoría>" (RN-16).  
> * **RF-42:** desde el ranking se puede ver, para cada jugador, los torneos de ese circuito y año en los que sumó, con los puntos de cada uno.

## **6\. Reglas de negocio: categorías y elegibilidad**

> * **RN-01:** las categorías van de 8va (más baja) a 1ra (más alta).  
> * **RN-02:** un circuito es de categoría pura o de categoría suma.  
> * **RN-03:** en una categoría suma, la suma de las categorías de los dos jugadores debe ser igual o mayor al valor del torneo (ejemplo, en suma 9 pueden jugar 4ta \+ 5ta, 6ta \+ 3ra o 5ta \+ 6ta).  
> * **RN-04:** los circuitos son femeninos, masculinos o mixtos. Todos sus torneos son del tipo del circuito, y el tipo no cambia después de crear el circuito.  
> * **RN-05:** una mujer puede inscribirse en un torneo masculino de categoría pura con un hándicap de 2 categorías: una jugadora de 5ta puede jugar un torneo de 7ma masculino.  
> * **RN-06:** en los torneos de suma se usa la categoría real del jugador, sin importar el sexo (no se aplica hándicap).  
> * **RN-07:** el ranking anual es uno por circuito y por jugador: suma los puntos que el jugador ganó en los torneos de ese circuito durante el año. Si un jugador asciende y pasa a jugar otro circuito, empieza ese circuito sin puntos. Ejemplo: un jugador de 7ma gana torneos, lo ascienden a 6ta y en el circuito de 6ta arranca en cero.  
> * **RN-08:** un jugador no puede estar en más de una pareja en el mismo torneo.  
> * **RN-09:** en un circuito de categoría pura puede jugar un jugador de una categoría más baja (un 8va en un torneo de 7ma), pero no uno de una categoría más alta, salvo por el hándicap de RN-05.  
> * **RN-10:** en los torneos mixtos, cada pareja es de un hombre y una mujer. No se aplica el hándicap de RN-05.  
> * **RN-11:** la categoría que declara un jugador nuevo se acepta al inscribirse. El dueño la puede corregir después (RF-22).  
> * **RN-12:** la categoría de un jugador es propia de cada dueño y vale para todos los circuitos de ese dueño. Ejemplo: un jugador puede ser de 6ta en todos los circuitos de Juan y de 7ma en todos los de Raúl.  
> * **RN-13:** un hombre no puede jugar un torneo femenino.  
> * **RN-14:** los puntos de un torneo suman solo en el ranking anual de su circuito.  
> * **RN-15:** el 1 de enero todos los rankings arrancan de cero. Los de años anteriores quedan para consultar.  
> * **RN-16:** un jugador figura como ascendido o descendido si su categoría actual es distinta de la que tenía al terminar su primer torneo del año en ese circuito. Es ascenso si la categoría actual es más alta (RN-01) y descenso si es más baja.

## **7\. Reglas de competencia (Reglamento Deportivo Amateur APA)**

El relevamiento original indica que la clasificación de zonas y el ranking anual siguen el reglamento REGLAMENTO-DEPORTIVO-AMATEUR-APA.pdf (edición del 20 de febrero de 2023). El armado de zonas es la excepción: usa zonas de 4, el formato habitual en los clubes. Estas son las reglas que aplican al sistema:

### **7.1 Zonas y clasificación a la llave**

> * Las zonas son de 4 parejas. Si la cantidad de inscriptos no es divisible por 4, se arma la menor cantidad posible de zonas de 3: una si sobran 3 parejas, dos si sobran 2 y tres si sobra 1\.  
> * Las parejas se ordenan por el ranking anual del circuito, sumando los puntos de los dos jugadores. Las parejas sin puntos se ubican al final, por sorteo. En el primer torneo del año se sortean todas.  
> * La distribución de parejas en zonas se hace en serpentina (Cuadro 2 del reglamento): con 8 zonas, la zona A recibe a los preclasificados 1, 16, 17 y 32; la zona B, a 2, 15, 18 y 31\. Si hay zonas de 3, son las primeras (A, B, C).  
> * Zona de 4 (formato de club): en la primera ronda juegan 1 vs 4 y 2 vs 3, según el orden de ranking dentro de la zona; en la segunda, ganador contra ganador y perdedor contra perdedor. Cada pareja juega 2 partidos.  
> * Zona de 3: todos contra todos. Cada pareja juega 2 partidos.  
> * Clasifican siempre el 1ro y el 2do de cada zona. La llave es la más chica en la que entran todos ellos: 4, 8, 16 o 32 parejas.  
> * Terceros: clasifican solo los necesarios para completar la llave. Los lugares que quedan libres en la llave se completan con los mejores terceros de todas las zonas, ordenados por puntos, diferencia de sets, diferencia de games, games a favor y sorteo.  
> * Si los terceros no alcanzan para completar la llave, los primeros de las primeras zonas (las de los mejores preclasificados) pasan la primera ronda sin jugar (bye).  
> * Cruces: dos parejas de la misma zona no se enfrentan en la primera ronda de la llave, y el 1ro y el 2do de una zona van en mitades opuestas.  
> * La llave es de eliminación simple. No se juega el partido por el tercer puesto. (Art. 3 y Art. 6 l)

Llave según la cantidad de parejas inscriptas:

> * 3 a 5 parejas: zona única, todos contra todos. El 1ro es el campeón. Con menos de 3 parejas el torneo no se juega.  
> * 6 a 8 parejas: 2 zonas, 4 clasificados directos, llave de 4\.  
> * 9 a 12 parejas: 3 zonas, 6 clasificados directos y 2 terceros, llave de 8\.  
> * 13 a 16 parejas: 4 zonas, 8 clasificados directos, llave de 8\.  
> * 17 a 20 parejas: 5 zonas, 10 clasificados directos, 5 terceros y 1 bye, llave de 16\.  
> * 21 a 24 parejas: 6 zonas, 12 clasificados directos y 4 terceros, llave de 16\.  
> * 25 a 28 parejas: 7 zonas, 14 clasificados directos y 2 terceros, llave de 16\.  
> * 29 a 32 parejas: 8 zonas, 16 clasificados directos, llave de 16\.

### **7.2 Puntos y desempate en zona**

> * Partido ganado: 2 puntos. Partido jugado y perdido: 1 punto. Partido perdido por W.O.: 0 puntos. (Art. 6 d)  
> * Un W.O. se registra como 6-0 / 6-0. Un W.O. en el 2do o 3er partido de la zona descalifica a la pareja. (Art. 6 e)  
> * Abandono: el set en curso se completa hasta 6 a favor del rival y los sets restantes se cuentan 6-0. (Art. 6 g)  
> * Desempate, en este orden: diferencia de sets, diferencia de games, games a favor, resultado entre las parejas empatadas, sorteo. (Art. 6 f)

### **7.3 Formato de partido**

> * Al mejor de 3 sets, con tie break en 6-6. El tercer set es completo. (Art. 6 b y c)

### **7.4 Puntaje del ranking**

| Instancia alcanzada | Puntos |
| :---- | :---- |
| Campeón | 1000 |
| Finalista | 800 |
| Semifinal | 600 |
| Cuartos de final | 400 |
| Octavos de final | 200 |
| Eliminado en la zona | 100 |

Los puntos de las primeras cinco instancias son los del reglamento (Art. 9). Los 100 puntos por quedar eliminado en la zona son propios del sistema. En torneos de más de 32 parejas, perder en 16avos suma 150\. En una zona única, el 1ro suma 1000, el 2do 800 y el resto 100\. No suma puntos la pareja descalificada en la zona ni la que no jugó ningún partido. Cada jugador recibe los puntos completos de su pareja, y el ranking es la suma de los puntos del año. En caso de empate queda arriba quien ganó más torneos y, si siguen iguales, quien jugó más finales. Si el empate sigue, comparten el puesto.

### **7.5 Programación horaria (referencia)**

> * El reglamento fija mínimos de 75 minutos entre partidos de zona y 90 en la llave, al menos 4 horas entre el inicio de dos partidos de una misma pareja en el mismo día, y horario de inicio entre las 9:00 y las 22:30. (Art. 5 g, h, i)  
> * El relevamiento define 90 minutos por partido para todo el torneo (RF-24) y partidos seguidos para una misma pareja (RF-33).

### **7.6 Reglas del reglamento que no aplican**

Quedan fuera del sistema las reglas propias de los torneos oficiales de APA: requisitos de sedes, afiliación a APA, certificado de aptitud física, pases entre instituciones, colegio de fiscales, categorías de menores y veteranos, copa conjunto e indumentaria.

## **8\. Entidades preliminares**

Base para el modelo de datos:

> * **Usuario (dueño):** datos de acceso y contacto.  
> * **Circuito:** dueño, nombre, tipo (femenino, masculino o mixto), tipo de categoría (pura o suma), valor de la categoría.  
> * **Complejo:** dueño, nombre, dirección.  
> * **Cancha:** complejo, nombre o número.  
> * **Torneo:** circuito (del que toma el tipo), sede principal, canchas seleccionadas (de uno o más complejos), días y franjas horarias, fecha de cierre de inscripción, cupo máximo de parejas, estado, link de inscripción, banner.  
> * **Jugador:** dueño, nombre, apellido, DNI (único por dueño), sexo, categoría, teléfono. Compartido entre los circuitos del dueño.  
> * **Historial de categoría:** jugador, categoría anterior, categoría nueva, fecha, quién la cambió.  
> * **Inscripción (pareja):** torneo, jugador 1, jugador 2, fecha y hora de inscripción, pago de cada jugador, origen (link público o carga manual), estado (anotada o confirmada).  
> * **Zona:** torneo, letra, parejas.  
> * **Partido:** torneo, zona o ronda de llave, pareja 1, pareja 2, cancha, horario, resultado por set, W.O. o abandono.  
> * **Ranking:** circuito, jugador, año, puntos.