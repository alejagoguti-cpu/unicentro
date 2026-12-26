# Unicentro y Hotel InterContinental en 3D

Modelo 3D navegable del barrio de Unicentro, en Bogotá, con el Hotel InterContinental (antes La Fontana) en el centro del trabajo. Las vías, los andenes, los edificios, el relieve, los árboles, los postes y las direcciones salen de los datos abiertos de la ciudad; el hotel y el centro comercial están rehechos a partir de fotografías.

Se abre en el navegador, sin instalar nada: **https://alejagoguti-cpu.github.io/unicentro/**

- **Volar**: arrastre para girar, clic derecho o dos dedos para desplazar, rueda para acercar, doble clic para ir a un punto.
- **Caminar**: W A S D o flechas; Shift para ir más rápido.
- **Sol**: el arco de abajo a la izquierda usa la posición real del sol en Bogotá para la fecha y la hora elegidas.
- **Imagen**: guarda la vista actual en alta calidad.

El mismo barrio es también el escenario de un juego, en `juego.html`.

## De dónde salen los datos

- Ortofotos 2014, 2017 y 2020, construcciones, lotes, vías, andenes, relieve, placas domiciliarias y mobiliario: IDECA, Catastro Distrital, EAAB y FAC (Mapas Bogotá).
- Árboles: Censo del Arbolado Urbano, Jardín Botánico de Bogotá.
- Cerros: AWS Terrain Tiles.

## Créditos

- Fachadas: colaboradores de Panoramax (CC BY-SA 4.0), Open Images (CC BY 2.0) y Wikimedia Commons: Felipe Restrepo Acosta (CC BY-SA 3.0), VivianaGarcia010 (CC BY-SA 4.0) y Yuriy Shapiro (CC BY 3.0). El hotel se modeló a partir de fotos propias.
- Personas y animales: Microsoft Rocketbox (MIT).
- Vehículos y objetos, en Sketchfab (CC BY): goooddenis, creativelion, David_Holiday, comrade1280, ProPolyModels, vic.salas, ostapblendercg, albentan2012 y MrUnityCreations.
- Cielos, troncos, materas, plantas y materiales: Poly Haven y ambientCG (CC0).
- Motor 3D: three.js (MIT).

## Límites

- Salvo Unicentro, el hotel y los vecinos de las esquinas suroccidental y nororiental de la 127 con 15, no toda casa lleva su propia fachada: son fotos reales de Bogotá puestas sobre el volumen catastral de cada edificio.
- El hotel está modelado con vanos, balcones, galerías y cubiertas. Los frentes visibles se midieron sobre fotos y catastro; los patios y las alas de atrás son una interpretación con la misma gramática. No reemplaza un levantamiento arquitectónico.
- Los avisos de los locales vecinos son inventados.
- El patio, las rejas, la portería, la rampa, la plazoleta y la demarcación del cruce se midieron sobre el ortofoto público de 2014 y se ajustaron con fotos recientes. La profundidad de la rampa (1,85 m) es estimada. El trazado y el ancho del canal de la 127 salen del ortofoto; su profundidad (unos 2,9 m) y los cabezales son estimados. El paradero 184A01, la garita y los pisos del andén se modelaron a partir de fotos; sus medidas son aproximadas. Los carros son de relleno: circulan por la derecha según las calzadas del catastro y obedecen los semáforos, cuyos tiempos son supuestos.
- Las imágenes aéreas son de 2014, 2017 y 2020; algo puede haber cambiado.
- Las medidas sirven para estudiar y presentar. Para construir hace falta el levantamiento en sitio.
