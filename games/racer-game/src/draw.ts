import { HEIGHT, SHIP_Y, SPEED, WIDTH, type Race } from './race'

function polygon(ctx: CanvasRenderingContext2D, points: number[][], fill: string) {
  ctx.beginPath()
  points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))
  ctx.closePath()
  ctx.fillStyle = fill
  ctx.fill()
}

export function pilotColors(colorBlindMode: boolean) {
  return colorBlindMode ? ['#65caff', '#ffe05c'] : ['#83e8da', '#ffaf7a']
}

export function draw(
  canvas: HTMLCanvasElement,
  ctx: CanvasRenderingContext2D,
  race: Race,
  colors: string[],
  disableFlashing: boolean,
) {
  const ratio = Math.min(window.devicePixelRatio || 1, 2)
  const width = Math.round(canvas.clientWidth * ratio)
  const height = Math.round(canvas.clientHeight * ratio)
  if (width < 2 || height < 1) return
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width
    canvas.height = height
  }
  const half = width / 2
  const scale = Math.min(half / WIDTH, height / HEIGHT)
  ctx.fillStyle = '#09111d'
  ctx.fillRect(0, 0, width, height)
  const sceneryTime = disableFlashing ? 0 : race.elapsed
  race.ships.forEach((ship, index) => {
    const accent = colors[index]
    ctx.save()
    ctx.translate(half * index + (half - WIDTH * scale) / 2, (height - HEIGHT * scale) / 2)
    ctx.scale(scale, scale)
    ctx.beginPath()
    ctx.rect(0, 0, WIDTH, HEIGHT)
    ctx.clip()
    ctx.fillStyle = '#101e2c'
    ctx.fillRect(0, 0, WIDTH, HEIGHT)
    for (let i = 0; i < 75; i++) {
      const depth = 1 + i % 3
      ctx.fillStyle = ['#435263', '#627789', '#9cabb7'][depth - 1]
      ctx.fillRect((i * 73 + 19) % WIDTH, (i * 131 + sceneryTime * 9 * depth) % HEIGHT, 1, depth)
    }
    ctx.strokeStyle = '#394859'
    ctx.setLineDash([6, 18])
    ctx.lineDashOffset = -(sceneryTime * SPEED % 24)
    ctx.beginPath()
    for (const x of [100, 200]) { ctx.moveTo(x, 0); ctx.lineTo(x, HEIGHT) }
    ctx.stroke()
    ctx.setLineDash([])
    for (const rock of race.rocks) {
      ctx.save()
      ctx.translate(rock.x, rock.y)
      ctx.rotate(rock.x + (disableFlashing ? 0 : rock.y / 150))
      ctx.scale(rock.radius / 19, rock.radius / 19)
      polygon(ctx, [[-19,-4],[-12,-15],[2,-19],[16,-10],[19,4],[9,17],[-7,18],[-17,9]], '#b49b87')
      polygon(ctx, [[-12,-15],[2,-19],[16,-10],[3,-5],[-8,-7]], '#e0cab1')
      polygon(ctx, [[3,-5],[16,-10],[19,4],[9,17],[0,9]], '#826f68')
      ctx.restore()
    }
    ctx.translate(ship.x, SHIP_Y)
    if (ship.crashed) {
      polygon(ctx, [[0,-23],[5,-8],[20,-15],[10,0],[22,7],[6,9],[0,24],[-6,8],[-22,13],[-12,0],[-19,-13],[-5,-8]], '#ffd481')
    } else {
      const flame = 21 + 4 * Math.sin(sceneryTime * 24)
      polygon(ctx, [[-5,8],[0,flame],[5,8]], '#ffca76')
      polygon(ctx, [[0,-15],[14,12],[0,7],[-14,12]], accent)
      polygon(ctx, [[0,-8],[4,4],[-4,4]], '#193247')
    }
    ctx.restore()
  })
  ctx.fillStyle = '#506171'
  ctx.fillRect(Math.floor(half), 0, Math.max(1, ratio), height)
}
