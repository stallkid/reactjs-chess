import React, { Component } from 'react';
import "./Board.css";
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faChessRook, faChessQueen, faChessKing,
  faChessKnight, faChessBishop, faChessPawn } from "@fortawesome/free-solid-svg-icons";

export const parsePosition = (position) => {
    if (!position || typeof position !== "string" || position.length !== 2) {
        return null;
    }

    const file = position.charAt(0).toLowerCase();
    const rank = Number(position.charAt(1));
    if (file < "a" || file > "h" || rank < 1 || rank > 8) {
        return null;
    }

    return { file: file.charCodeAt(0) - "a".charCodeAt(0), rank };
};

const isOccupiedAt = (file, rank, pieces) =>
    pieces.some(candidate => {
        const position = parsePosition(candidate.position);
        return position && position.file === file && position.rank === rank;
    });

const isPathClear = (from, to, pieces) => {
    const origin = parsePosition(from);
    const destination = parsePosition(to);
    const fileDiff = destination.file - origin.file;
    const rankDiff = destination.rank - origin.rank;
    const fileStep = fileDiff === 0 ? 0 : (fileDiff > 0 ? 1 : -1);
    const rankStep = rankDiff === 0 ? 0 : (rankDiff > 0 ? 1 : -1);
    let file = origin.file + fileStep;
    let rank = origin.rank + rankStep;

    while (file !== destination.file || rank !== destination.rank) {
        if (isOccupiedAt(file, rank, pieces)) return false;
        file += fileStep;
        rank += rankStep;
    }

    return true;
};

const pieceAttacksPosition = (piece, position, pieces) => {
    const origin = parsePosition(piece.position);
    const destination = parsePosition(position);
    if (!origin || !destination) return false;

    const fileDiff = destination.file - origin.file;
    const rankDiff = destination.rank - origin.rank;
    if (fileDiff === 0 && rankDiff === 0) return false;
    switch (piece.type) {
        case "pawn":
            return Math.abs(fileDiff) === 1 &&
                rankDiff === (piece.style === "chess-piece-silver" ? 1 : -1);
        case "knight":
            return (Math.abs(fileDiff) === 1 && Math.abs(rankDiff) === 2) ||
                (Math.abs(fileDiff) === 2 && Math.abs(rankDiff) === 1);
        case "king":
            return Math.abs(fileDiff) <= 1 && Math.abs(rankDiff) <= 1 &&
                (fileDiff !== 0 || rankDiff !== 0);
        case "rook":
            if (fileDiff !== 0 && rankDiff !== 0) return false;
            break;
        case "bishop":
            if (Math.abs(fileDiff) !== Math.abs(rankDiff)) return false;
            break;
        case "queen":
            if (fileDiff !== 0 && rankDiff !== 0 &&
                Math.abs(fileDiff) !== Math.abs(rankDiff)) return false;
            break;
        default:
            return false;
    }

    return isPathClear(piece.position, position, pieces);
};

export const isSquareAttacked = (position, attackingStyle, pieces) =>
    pieces.some(piece => piece.style === attackingStyle &&
        pieceAttacksPosition(piece, position, pieces));

export const isKingInCheck = (team, pieces) => {
    const teamStyle = `chess-piece-${team}`;
    const king = pieces.find(piece => piece.type === "king" && piece.style === teamStyle);
    if (!king) return true;

    const opposingStyle = team === "silver" ? "chess-piece-gold" : "chess-piece-silver";
    return isSquareAttacked(king.position, opposingStyle, pieces);
};

export const isValidMove = (piece, from, to, pieces = []) => {
    const origin = parsePosition(from);
    const destination = parsePosition(to);
    if (!piece || !origin || !destination) {
        return false;
    }

    const fileDiff = destination.file - origin.file;
    const rankDiff = destination.rank - origin.rank;
    if (fileDiff === 0 && rankDiff === 0) {
        return false;
    }

    const destinationPiece = pieces.find(candidate => candidate.position === to);
    if (destinationPiece &&
        (destinationPiece.style === piece.style || destinationPiece.type === "king")) {
        return false;
    }

    switch (piece.type) {
        case "rook":
            if (fileDiff !== 0 && rankDiff !== 0) return false;
            break;
        case "bishop":
            if (Math.abs(fileDiff) !== Math.abs(rankDiff)) return false;
            break;
        case "queen":
            if (fileDiff !== 0 && rankDiff !== 0 &&
                Math.abs(fileDiff) !== Math.abs(rankDiff)) return false;
            break;
        case "king":
            if (Math.abs(fileDiff) > 1 || Math.abs(rankDiff) > 1) return false;
            break;
        case "knight":
            if (!((Math.abs(fileDiff) === 1 && Math.abs(rankDiff) === 2) ||
                  (Math.abs(fileDiff) === 2 && Math.abs(rankDiff) === 1))) return false;
            break;
        case "pawn": {
            const direction = piece.style === "chess-piece-silver" ? 1 : -1;
            const startingRank = piece.style === "chess-piece-silver" ? 2 : 7;

            if (fileDiff === 0) {
                if (rankDiff === direction) {
                    if (destinationPiece) return false;
                } else if (rankDiff === direction * 2 &&
                           origin.rank === startingRank &&
                           !destinationPiece &&
                           !isOccupiedAt(origin.file, origin.rank + direction, pieces)) {
                    // The pawn may move two squares from its starting rank.
                } else {
                    return false;
                }
            } else if (Math.abs(fileDiff) === 1 && rankDiff === direction) {
                if (!destinationPiece || destinationPiece.style === piece.style) return false;
            } else {
                return false;
            }
            return true;
        }
        default:
            return false;
    }

    if ((piece.type === "rook" || piece.type === "bishop" ||
         piece.type === "queen") && !isPathClear(from, to, pieces)) {
        return false;
    }

    return true;
};

export const isLegalMove = (piece, from, to, pieces = []) => {
    if (!isValidMove(piece, from, to, pieces)) return false;

    const simulatedPieces = pieces
        .filter(candidate => candidate.position !== from && candidate.position !== to)
        .concat({ ...piece, position: to });
    const team = piece.style === "chess-piece-silver" ? "silver" : "gold";
    return !isKingInCheck(team, simulatedPieces);
};

export const hasLegalMove = (team, pieces, positions) =>
    pieces.some(piece => piece.style === `chess-piece-${team}` &&
        positions.some(position =>
            isLegalMove(piece, piece.position, position, pieces)));

export const getCheckStatus = (team, pieces, positions) => {
    if (!isKingInCheck(team, pieces)) return "playing";
    return hasLegalMove(team, pieces, positions) ? "check" : "checkmate";
};

class Board extends Component {

    constructor(props) {
        super(props);
        this.state = {
            positions: [
                'a1', 'a2', 'a3', 'a4', 'a5', 'a6', 'a7', 'a8',
                'b1', 'b2', 'b3', 'b4', 'b5', 'b6', 'b7', 'b8',
                'c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7', 'c8',
                'd1', 'd2', 'd3', 'd4', 'd5', 'd6', 'd7', 'd8',
                'e1', 'e2', 'e3', 'e4', 'e5', 'e6', 'e7', 'e8',
                'f1', 'f2', 'f3', 'f4', 'f5', 'f6', 'f7', 'f8',
                'g1', 'g2', 'g3', 'g4', 'g5', 'g6', 'g7', 'g8',
                'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'h7', 'h8'
            ],
            silverPieces: [
                { position: "a2", type: "pawn", style: "chess-piece-silver", icon: faChessPawn},
                { position: "b2", type: "pawn", style: "chess-piece-silver", icon: faChessPawn},
                { position: "c2", type: "pawn", style: "chess-piece-silver", icon: faChessPawn},
                { position: "d2", type: "pawn", style: "chess-piece-silver", icon: faChessPawn},
                { position: "e2", type: "pawn", style: "chess-piece-silver", icon: faChessPawn},
                { position: "f2", type: "pawn", style: "chess-piece-silver", icon: faChessPawn},
                { position: "g2", type: "pawn", style: "chess-piece-silver", icon: faChessPawn},
                { position: "h2", type: "pawn", style: "chess-piece-silver", icon: faChessPawn},
                { position: "a1", type: "rook", style: "chess-piece-silver", icon: faChessRook},
                { position: "h1", type: "rook", style: "chess-piece-silver", icon: faChessRook},
                { position: "b1", type: "knight", style: "chess-piece-silver", icon: faChessKnight},
                { position: "g1", type: "knight", style: "chess-piece-silver", icon: faChessKnight},
                { position: "c1", type: "bishop", style: "chess-piece-silver", icon: faChessBishop},
                { position: "f1", type: "bishop", style: "chess-piece-silver", icon: faChessBishop},
                { position: "d1", type: "queen", style: "chess-piece-silver", icon: faChessQueen},
                { position: "e1", type: "king", style: "chess-piece-silver", icon: faChessKing}
            ],
            goldenPieces: [
                { position: "a7", type: "pawn", style: "chess-piece-gold", icon: faChessPawn},
                { position: "b7", type: "pawn", style: "chess-piece-gold", icon: faChessPawn},
                { position: "c7", type: "pawn", style: "chess-piece-gold", icon: faChessPawn},
                { position: "d7", type: "pawn", style: "chess-piece-gold", icon: faChessPawn},
                { position: "e7", type: "pawn", style: "chess-piece-gold", icon: faChessPawn},
                { position: "f7", type: "pawn", style: "chess-piece-gold", icon: faChessPawn},
                { position: "g7", type: "pawn", style: "chess-piece-gold", icon: faChessPawn},
                { position: "h7", type: "pawn", style: "chess-piece-gold", icon: faChessPawn},
                { position: "a8", type: "rook", style: "chess-piece-gold", icon: faChessRook},
                { position: "h8", type: "rook", style: "chess-piece-gold", icon: faChessRook},
                { position: "b8", type: "knight", style: "chess-piece-gold", icon: faChessKnight},
                { position: "g8", type: "knight", style: "chess-piece-gold", icon: faChessKnight},
                { position: "c8", type: "bishop", style: "chess-piece-gold", icon: faChessBishop},
                { position: "f8", type: "bishop", style: "chess-piece-gold", icon: faChessBishop},
                { position: "d8", type: "queen", style: "chess-piece-gold", icon: faChessQueen},
                { position: "e8", type: "king", style: "chess-piece-gold", icon: faChessKing}
            ],
            reset: true,
            currentTurn: "silver",
            gameStatus: "playing",
            draggedPosition: null,
            highlightedPositions: [],
            capturePositions: []
        };
    }

    paintTheField(value, index) {
        const fieldLetter = value.split("")[0];
        if( fieldLetter === "a" || fieldLetter === "c"
            || fieldLetter === "e" || fieldLetter === "g") {
                return (index % 2 === 0) ? 'white' : 'black';
        } else {
            return (index % 2 === 0) ? 'black' : 'white';
        }
    }

    getPieceType = (type) => {
        switch (type) {
            case "fa-chess-rook":
                return faChessRook;
            case "fa-chess-queen":
                return faChessQueen;
            case "fa-chess-king":
                return faChessKing;
            case "fa-chess-knight":
                return faChessKnight;
            case "fa-chess-bishop":
                return faChessBishop;
            case "fa-chess-pawn":
                return faChessPawn;
            default:
                break;
        }
    }

    onDragStart = (event, id) => {
        const allPieces = [...this.state.goldenPieces, ...this.state.silverPieces];
        const piece = allPieces.find(candidate => candidate.position === id);
        if (this.state.gameStatus === "checkmate" ||
            !piece || piece.style !== `chess-piece-${this.state.currentTurn}`) {
            event.preventDefault();
            this.clearHighlights();
            return;
        }

        if (event.dataTransfer) {
            event.dataTransfer.setData("text/plain", id);
        }
        const highlightedPositions = this.state.positions.filter(position =>
            isLegalMove(piece, id, position, allPieces));
        const capturePositions = highlightedPositions.filter(position =>
            allPieces.some(candidate =>
                candidate.position === position && candidate.style !== piece.style));
        this.setState({
            draggedPosition: id,
            highlightedPositions,
            capturePositions
        });
    }

    clearHighlights = () => {
        this.setState({
            draggedPosition: null,
            highlightedPositions: [],
            capturePositions: []
        });
    }

    onDrop(event, position) {
        event.preventDefault();
        const id = this.state.draggedPosition ||
            (event.dataTransfer &&
                (event.dataTransfer.getData("text/plain") ||
                 event.dataTransfer.getData("id")));
        this.clearHighlights();
        if (this.state.gameStatus === "checkmate" || !id || id === position) return;

        const goldenPiece = this.state.goldenPieces.find(piece => piece.position === id);
        const silverPiece = this.state.silverPieces.find(piece => piece.position === id);
        const piece = goldenPiece || silverPiece;
        if (!piece || piece.style !== `chess-piece-${this.state.currentTurn}`) return;

        const allPieces = [...this.state.goldenPieces, ...this.state.silverPieces];
        if (!isLegalMove(piece, id, position, allPieces)) return;

        let movedPiece = { ...piece, position };
        if (movedPiece.type === "pawn" &&
            (position.charAt(1) === "8" || position.charAt(1) === "1")) {
            movedPiece = {
                ...movedPiece,
                type: "queen",
                icon: faChessQueen
            };
        }

        const movePiece = teamPieces => teamPieces
            .filter(candidate => candidate.position !== position)
            .map(candidate => candidate.position === id ? movedPiece : candidate);
        const nextGoldenPieces = piece.style === "chess-piece-gold"
            ? movePiece(this.state.goldenPieces)
            : this.state.goldenPieces.filter(candidate => candidate.position !== position);
        const nextSilverPieces = piece.style === "chess-piece-silver"
            ? movePiece(this.state.silverPieces)
            : this.state.silverPieces.filter(candidate => candidate.position !== position);
        const nextTurn = this.state.currentTurn === "silver" ? "gold" : "silver";
        const nextPieces = [...nextGoldenPieces, ...nextSilverPieces];

        this.setState({
            goldenPieces: nextGoldenPieces,
            silverPieces: nextSilverPieces,
            currentTurn: nextTurn,
            gameStatus: getCheckStatus(nextTurn, nextPieces, this.state.positions),
            draggedPosition: null,
            highlightedPositions: [],
            capturePositions: []
        });
    }

    onDragOver(event, cat) {
        event.preventDefault();
    }

    startTheGame = (boardPosition) => {
        console.log(this.state);
        const goldenPiece = this.state.goldenPieces.find( piece => piece.position === boardPosition);
        const silverPiece = this.state.silverPieces.find( piece => piece.position === boardPosition);
        let element = null;
        if (goldenPiece) {
            const captureClass = this.state.capturePositions.includes(boardPosition)
                ? " chess-piece-capturable"
                : "";
            const isDraggable = this.state.currentTurn === "gold" &&
                this.state.gameStatus !== "checkmate";
            element = (
                <div id={`${boardPosition}-placeholder`} draggable={isDraggable}
                    onDragStart={(e) => this.onDragStart(e, boardPosition)}
                    onDragEnd={this.clearHighlights}>
                    <FontAwesomeIcon id={`${boardPosition}-piece`}
                        className={goldenPiece.style + captureClass} icon={goldenPiece.icon} />
                </div>
            );
        } else if (silverPiece) {
            const captureClass = this.state.capturePositions.includes(boardPosition)
                ? " chess-piece-capturable"
                : "";
            const isDraggable = this.state.currentTurn === "silver" &&
                this.state.gameStatus !== "checkmate";
            element = (
                <div id={`${boardPosition}-placeholder`} draggable={isDraggable}
                    onDragStart={(e) => this.onDragStart(e, boardPosition)}
                    onDragEnd={this.clearHighlights}>
                    <FontAwesomeIcon id={`${boardPosition}-piece`}
                        className={silverPiece.style + captureClass} icon={silverPiece.icon} />
                </div>
            );
        }
        return element;
    }

    render() {
        const currentTurnName = this.state.currentTurn === "silver" ? "Prata" : "Dourado";
        const statusMessage = this.state.gameStatus === "checkmate"
            ? `Xeque-mate! ${this.state.currentTurn === "silver" ? "Dourado" : "Prata"} venceu.`
            : `Vez de ${currentTurnName}${this.state.gameStatus === "check" ? " - Xeque!" : ""}`;
        let board = null;
        board = (
            this.state.positions.map( (value, index) => {
                const piece = this.startTheGame(value);
                const highlightClass = this.state.highlightedPositions.includes(value)
                    ? ' move-highlight'
                    : '';
                return <div id={value} key={value}
                    className={'chess-field ' + this.paintTheField(value, index) + highlightClass}
                    onDrop={(e) => this.onDrop(e, value)} onDragOver={(e) => this.onDragOver(e)}>
                        {piece}
                    </div>
            })
        );
        
        return(
            <div className="container">
                <p className={`turn-indicator ${this.state.gameStatus}`}>
                    {statusMessage}
                </p>
                <div className="chess-board">
                    {board}
                </div>
            </div>
        )
    }
}

export default Board;