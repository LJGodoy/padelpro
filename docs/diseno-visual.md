# **Diseño visual: Sistema de gestión de circuitos de pádel**

Este documento define cómo se ve el sistema. El dueño del proyecto aprobó el aspecto el 3 de diciembre de 2026, y quien programe las pantallas lo tiene que respetar.  
Las pantallas de la sección 6 están también en [pantallas.html](https://drive.google.com/file/d/1BH4PQLpeDALXexvehcfc3MWI8yV2tj8-/view), con los dibujos y las medidas exactas. Es una referencia visual, no el código del sistema.

## **1\. Colores**

Todos los circuitos usan los mismos colores.

| Color | Nombre | Para qué se usa |
| :---- | :---- | :---- |
| ████ \#000000 | Negro | Encabezados y texto |
| ████ \#FFFFFF | Blanco | Fondo de las pantallas de trabajo |
| ████ \#0B4527 | Verde oscuro | Fondo de la portada, opción elegida y estados como "Confirmada" |
| ████ \#14833F | Verde cancha | Partidos y dibujo de la portada |
| ████ \#D6F537 | Fluo | Botón principal, pelota del ganador y datos que se tienen que destacar |
| ████ \#CFDDD3 | Línea | Separadores de las listas |
| ████ \#5F7568 | Borde | Borde de los campos |
| ████ \#40534A | Texto secundario | Aclaraciones y botones desactivados |
| ████ \#E3EAE5 | Desactivado | Fondo de los botones desactivados |
| ████ \#B3261E | Rojo | Solo errores y acciones que borran datos |

> * El fluo lleva texto negro encima, o va sobre negro o verde oscuro.  
> * No se escribe en fluo sobre blanco ni sobre verde cancha, porque no se lee bien.  
> * Un estado nunca se indica solo con el color: siempre lleva texto, negrita o un dibujo.

## **2\. Tipografía**

Se usa Archivo, gratuita, en su versión variable de peso y ancho. La publica el propio sistema, sin pedirla a Google.

| Texto | Tamaño | Peso | Ancho |
| :---- | :---- | :---- | :---- |
| Título de pantalla | 28 a 30 px | 850 | 112% |
| Subtítulo | 18 px | 800 | 100% |
| Botón | 17 px | 700 | 100% |
| Texto común | 16 px | 400 | 100% |
| Aclaración | 14 px | 400 | 100% |
| Resultado de un partido | 20 a 32 px | 400, y 800 para el ganador | 85%, con números del mismo ancho |

## **3\. Partidos**

> * Cada partido se dibuja como una cancha vista desde arriba, con una pareja a cada lado de la red.  
> * La pareja ganadora va en negrita y con la pelota al lado del resultado.  
> * Si el partido no se jugó, el día, la hora y la cancha ocupan el lugar del resultado. Si el torneo usa varios complejos, se agrega el nombre del complejo.  
> * La agenda muestra los partidos de un complejo en una sola lista, por horario y cancha, sin el dibujo de la cancha para que entren más.  
> * En el celular, la llave muestra una ronda por vez.  
> * El dibujo de la cancha se usa solo para partidos. Los formularios, los inscriptos y los pagos son listas simples.

## **4\. Portada del torneo**

> * Arriba va el banner del dueño, completo y sin recortar. Al tocarlo se agranda.  
> * Si el torneo no tiene banner, va el dibujo de la paleta y la pelota.  
> * Debajo van siempre, como texto, el nombre, el tipo, la fecha, el lugar, los lugares disponibles y el botón "Inscribirse".

## **5\. Botones y campos**

> * Los botones principales y los campos miden unos 50 px de alto, con esquinas de 8 px.  
> * Cada pantalla tiene un solo botón fluo como máximo: el de la acción principal. Los demás son blancos con borde verde oscuro.  
> * Un botón que solo lleva a otra pantalla, como "Ver la llave", es negro.  
> * Al moverse con el teclado, el elemento elegido se marca con un borde bien visible.

## **6\. Pantallas de ejemplo**

Los nombres, los precios y el banner son inventados.  
![][image1]  
![][image2]  
![][image3]  
![][image4]  
![][image5]

[image1]: img/diseno-visual-image1.png
[image2]: img/diseno-visual-image2.png
[image3]: img/diseno-visual-image3.png
[image4]: img/diseno-visual-image4.png
[image5]: img/diseno-visual-image5.png