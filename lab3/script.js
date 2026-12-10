// Game is architectured with state design pattern
// There are four states:
// startScreen, startGame, gameOver, youWin

cbreakout = document.getElementById("cbreakout")
ctx = cbreakout.getContext("2d")

const screenWidth = cbreakout.width
const screenHeight = cbreakout.height

const brickWidth = 50
const brickHeight = 20
const brickStartX = 15
const brickStartY = 60

const paddleWidth = 90
const paddleHeight = 10
const paddleInitialX = screenWidth / 2 - paddleWidth / 2
const paddleInitialY = screenHeight - 30
const paddleSpeed = 400

const ballSize = 10
const initialBallSpeed = 380
const ballInitialX = screenWidth / 2 - ballSize / 2
const ballInitialY = paddleInitialY - ballSize - 5
const ballSpeedupIncr = 3

const numBrickCols = 10
const numBrickRows = 5
const brickRowColors = ["#993300", "#FF0000", "#FF99CC", "#00FF00", "#FFFF99"]

// Helpers
/**
 * Fills a full screen with one color
 * @param {string} color background color
 */
function clearBg(color = "black") {
    ctx.fillStyle = color
    ctx.fillRect(0, 0, screenWidth, screenHeight)
}

/**
 * Draws rectangle with bevel "3D" effect
 * @param {number} x horizontal coordinate
 * @param {number} y vertical coordinate
 * @param {number} width rectangle width
 * @param {number} height rectangle height
 * @param {string} color rectangle color
 */
function drawBevelRect(x, y, width, height, color) {
    const bev = 4;
    ctx.fillStyle = color
    ctx.fillRect(x, y, width, height)

    ctx.fillStyle = "rgba(255, 255, 255, 0.4)"
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(x + width, y)
    ctx.lineTo(x + width - bev, y + bev)
    ctx.lineTo(x + bev, y + bev)
    ctx.lineTo(x + bev, y + height - bev)
    ctx.lineTo(x, y + height)
    ctx.closePath()
    ctx.fill()

    // Donji i desni rub
    ctx.fillStyle = "rgba(0, 0, 0, 0.4)";
    ctx.beginPath();
    ctx.moveTo(x + width, y);
    ctx.lineTo(x + width, y + height);
    ctx.lineTo(x, y + height);
    ctx.lineTo(x + bev, y + height - bev);
    ctx.lineTo(x + width - bev, y + height - bev);
    ctx.lineTo(x + width - bev, y + bev);
    ctx.closePath();
    ctx.fill();
}

/**
 * Renders text to screen with given coordinates, alignment, color and font size
 * @param {string} text text to render
 * @param {number} x horizontal coordinate
 * @param {number} y vertical coordinate
 * @param {number} fontSize font size
 * @param {string} color text color
 * @param {string} textAlign center of horizontal alignment
 * @param {string} textBaseline center of vertical alignment
 */
function drawText(text, x, y, fontSize, color = "white", textAlign = "center", textBaseline = "middle") {
    ctx.fillStyle = color
    ctx.font = `bold ${fontSize}px Verdana`
    ctx.textAlign = textAlign
    ctx.textBaseline = textBaseline
    ctx.fillText(text, x, y)
}

/**
 * Detects collision between two objects via AABB method
 * @param {{x: number, y: number, width: number, height: number}} obj1 
 * @param {{x: number, y: number, width: number, height: number}} obj2 
 * @returns side that two objects collided with relative to obj1 (left, right, up, down or null)
 */
function detectAABB(obj1, obj2) {
    if (obj1.x + obj1.width >= obj2.x && obj1.x <= obj2.x + obj2.width) {
        if (obj1.y <= obj2.y + obj2.height && obj1.y + obj1.height >= obj2.y) {
            let collisionSide = null
            let collisionLen = null
            const lUp = obj1.y - (obj2.y + obj2.height)
            const lDown = (obj1.y + obj1.height) - obj2.y
            const lLeft = obj1.x - (obj2.x + obj2.width)
            const lRight = (obj1.x + obj1.width) - obj2.x
            const lMin = Math.min(Math.abs(lUp), Math.abs(lDown), Math.abs(lLeft), Math.abs(lRight))
            if (Math.abs(lUp) === lMin) {
                collisionSide = "up"
                collisionLen = lUp
            }
            else if (Math.abs(lDown) === lMin) {
                collisionSide = "down"
                collisionLen = lDown
            }
            else if (Math.abs(lLeft) === lMin) {
                collisionSide = "left"
                collisionLen = lLeft
            }
            else if (Math.abs(lRight) === lMin) {
                collisionSide = "right"
                collisionLen = lRight
            }

            return { side: collisionSide, len: collisionLen }
        }
    }
    return null
}

/**
 * Clamps a value between min and max values
 * @param {number} val value to clamp
 * @param {number} min minimum clamp value
 * @param {number} max maximum clamp value
 * @returns 
 */
function clamp(val, min, max) {
    return Math.min(Math.max(val, min), max)
}

/**
 * Generates bricks with required positions and colors
 * @returns array of 50 activated bricks with assigned coordinates and colors
 */
function initBricks() {
    let bricks = []
    for (let i = 0; i < numBrickRows; i++) {
        for (let j = 0; j < numBrickCols; j++) {
            bricks.push({ 
                x: brickStartX + j * (brickWidth + 30),
                y: brickStartY + i * (brickHeight + 15),
                color: brickRowColors[i],
                active: true
            })
        }
    }
    return bricks
}

// Game states
/**
 * Renders a title screen and waits for space press
 */
function startScreen() {
    clearBg()

    let x = screenWidth / 2
    let y = screenHeight / 2
    drawText("BREAKOUT", x, y, 36)
    // Half of title "BREAKOUT" (36px), 10px diff and half of "Press SPACE..."(18px)
    drawText("Press SPACE to begin", x, y + 36/2 + 10 + 18/2, 18)

    function handleSpacePress(ev) {
        if (ev.code === "Space") {
            document.removeEventListener("keydown", handleSpacePress)
            gameState = startGame
            gameState()
        }
    }

    document.addEventListener("keydown", handleSpacePress)
}

/**
 * Initializes and runs a game
 */
function startGame() {
    let time = undefined
    let bricks = initBricks()
    let score = 0
    const maxScore = parseInt(localStorage?.getItem("maxScore") ?? "0")
    const paddle = { x: paddleInitialX, y: paddleInitialY }
    const angle = Math.random() < 0.5 ? Math.PI / 4 : Math.PI * 3 / 4
    let ballSpeed = initialBallSpeed
    const ballSpeedX = ballSpeed * Math.cos(angle)
    const ballSpeedY = ballSpeed * Math.sin(angle)
    const ball = { x: ballInitialX, y: ballInitialY, vx: ballSpeedX, vy: -ballSpeedY }
    let movePaddleLeft = false
    let movePaddleRight = false
    function handlePaddleKeyPress(ev) {
        if (ev.key === "ArrowLeft" || ev.key === "a") 
            movePaddleLeft = ev.type === "keydown" ? true : false
        if (ev.key === "ArrowRight" || ev.key === "d") 
            movePaddleRight = ev.type === "keydown" ? true : false
    }
    document.addEventListener("keydown", handlePaddleKeyPress)
    document.addEventListener("keyup", handlePaddleKeyPress)
    function update(timestamp) {
        // Time
        if (!time) time = timestamp
        const deltaTime = (timestamp - time) / 1000
        time = timestamp

        // Input
        if (movePaddleLeft && paddle.x >= 0)
            paddle.x -= paddleSpeed * deltaTime
        if (movePaddleRight && paddle.x + paddleWidth <= screenWidth)
            paddle.x += paddleSpeed * deltaTime

        // Ball
        ball.x += ball.vx * deltaTime
        ball.y += ball.vy * deltaTime

        // Collisions
        // Window borders
        if (ball.x <= 0 && ball.vx < 0) {
            ball.x = 0
            ball.vx *= -1
        } 
        if (ball.x + ballSize >= screenWidth && ball.vx > 0) {
            ball.x = screenWidth - ballSize
            ball.vx *= -1
        }
        if (ball.y <= 0 && ball.vy < 0) {
            ball.y = 0
            ball.vy *= -1
        }
        if (ball.y + ballSize >= screenHeight && ball.vy > 0) {
            // Lost
            if (score > maxScore)
                localStorage.setItem("maxScore", score.toString())
            document.removeEventListener("keydown", handlePaddleKeyPress)
            document.removeEventListener("keyup", handlePaddleKeyPress)
            gameState = gameOver
            gameState()
            return
        }

        // Paddle + ball (AABB)
        const paddleBallColSide = detectAABB(
            { x: ball.x, y: ball.y, width: ballSize, height: ballSize },
            { x: paddle.x, y: paddle.y, width: paddleWidth, height: paddleHeight }
        )
        if (paddleBallColSide) {
            if (paddleBallColSide.side === "up" && ball.vy < 0) {
                ball.y -= paddleBallColSide.len
                ball.vy *= -1
            } else if (paddleBallColSide.side === "down" && ball.vy > 0) {
                let ballPlacementPercentage = (ball.x - (paddle.x + paddleWidth / 2) + ballSize / 2) / (paddleWidth / 2)
                let ballSpeedAngle = Math.atan2(ball.vy, ball.vx) - Math.PI / 6 * ballPlacementPercentage
                ballSpeedAngle = clamp(ballSpeedAngle, Math.PI * 1 / 6, Math.PI * 5 / 6);
                ball.vx = ballSpeed * Math.cos(ballSpeedAngle)
                ball.vy = ballSpeed * Math.sin(ballSpeedAngle)
                ball.y -= paddleBallColSide.len
                ball.vy *= -1
            } else if (paddleBallColSide.side === "left" && ball.vx < 0) {
                ball.x -= paddleBallColSide.len
                ball.vx *= -1
            } 
            else if (paddleBallColSide.side === "right" && ball.vx > 0) {
                ball.x -= paddleBallColSide.len
                ball.vx *= -1
            }
        }

        // Bricks + ball (AABB)
        for (let brick of bricks) {
            if (!brick.active) continue;
            const brickBallColSide = detectAABB(
                {x: ball.x, y: ball.y, width: ballSize, height: ballSize},
                {x: brick.x, y: brick.y, width: brickWidth, height: brickHeight}
            )
            if (brickBallColSide === null) continue
            if (brickBallColSide.side === "up" && ball.vy < 0) {
                ball.y -= brickBallColSide.len
                ball.vy *= -1
            }
            else if (brickBallColSide.side === "down" && ball.vy > 0) {
                ball.y -= brickBallColSide.len
                ball.vy *= -1
            }
            else if (brickBallColSide.side === "left" && ball.vx < 0) {
                ball.x -= brickBallColSide.len
                ball.vx *= -1
            }
            else if (brickBallColSide.side === "right" && ball.vx > 0) {
                ball.x -= brickBallColSide.len
                ball.vx *= -1
            }
            ballSpeed += ballSpeedupIncr
            ballSpeedAngle = Math.atan2(ball.vy, ball.vx)
            ball.vx = ballSpeed * Math.cos(ballSpeedAngle)
            ball.vy = ballSpeed * Math.sin(ballSpeedAngle)
            brick.active = false
            score += 1
            if (score >= bricks.length) {
                // Won
                if (score > maxScore)
                    localStorage.setItem("maxScore", score.toString())
                document.removeEventListener("keydown", handlePaddleKeyPress)
                document.removeEventListener("keyup", handlePaddleKeyPress)
                gameState = youWin
                gameState()
                return
            }
            break
        }

        // Rendering
        clearBg()
        drawText(`${score}`, 20, 20, 18, "white", "left", "top")
        drawText(`${maxScore}`, screenWidth - 100, 20, 18, "white", "right", "top")
        for (let brick of bricks) {
            if (!brick.active) continue
            drawBevelRect(brick.x, brick.y, brickWidth, brickHeight, brick.color)
        }
        drawBevelRect(paddle.x, paddle.y, paddleWidth, paddleHeight, "gray")
        drawBevelRect(ball.x, ball.y, ballSize, ballSize, "white")

        requestAnimationFrame(update)
    }
    requestAnimationFrame(update)
}

/**
 * Renders game over screen and waits for space press
 */
function gameOver() {
    clearBg()
    drawText("GAME OVER", screenWidth / 2, screenHeight / 2, 40, "yellow")

    function handleSpacePress(ev) {
        if (ev.code === "Space") {
            document.removeEventListener("keydown", handleSpacePress)
            gameState = startScreen
            gameState()
        }
    }
    document.addEventListener("keydown", handleSpacePress)
}

/**
 * Renders win screen and waits for space press
 */
function youWin() {
    clearBg()
    drawText("YOU WON!", screenWidth / 2, screenHeight / 2, 40, "yellow")
    function handleSpacePress(ev) {
        if (ev.code === "Space") {
            document.removeEventListener("keydown", handleSpacePress)
            gameState = startScreen
            gameState()
        }
    }
    document.addEventListener("keydown", handleSpacePress)
}

let gameState = startScreen
gameState()