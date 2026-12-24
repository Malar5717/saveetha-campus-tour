# Surface photographs

`surface-photos.js` and `surface-photos-lite.js` hold the photographed surfaces of the tour. The low quality setting loads the lite file. The tour works without either file and then draws its own textures.

Every source is free of copyright under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). None of them shows the campus, a person or a vehicle.

| Surface | Source |
| --- | --- |
| Broad leaves and hedge | Poly Haven [island_tree_01](https://polyhaven.com/a/island_tree_01), [searsia_lucida](https://polyhaven.com/a/searsia_lucida) |
| Feathery leaves | Poly Haven [jacaranda_tree](https://polyhaven.com/a/jacaranda_tree) |
| Palm fronds in the courts | ambientCG [Foliage001](https://ambientcg.com/a/Foliage001) |
| Lawn and its relief | ambientCG [Grass005](https://ambientcg.com/a/Grass005) |
| Soil | Poly Haven [dirt_floor](https://polyhaven.com/a/dirt_floor) |
| Palm bark | Poly Haven [palm_tree_bark](https://polyhaven.com/a/palm_tree_bark) |
| Tree bark | Poly Haven [japanese_camphor_bark](https://polyhaven.com/a/japanese_camphor_bark) |
| Asphalt | Poly Haven [asphalt_04](https://polyhaven.com/a/asphalt_04) |
| Wall plaster | Poly Haven [painted_plaster_wall](https://polyhaven.com/a/painted_plaster_wall) |
| Day sky | Poly Haven [kloofendal_48d_partly_cloudy_puresky](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky) |

To rebuild both files, run `node tools/surface-photos.mjs CACHE_DIR` with a cache folder outside the repository. The script downloads each source once. Add a row here when you add a source, and use CC0 sources only.
