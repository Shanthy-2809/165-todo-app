
const mongoose = require('mongoose');

const TodoController = {

  // Création d'une nouvelle tâche
  createTodo: async (req, res) => {
    try {
      const { Todo } = req.app.locals.models;
      const { text, date } = req.body;

      if (typeof text !== 'string' || text.trim() === '') {
        return res.status(400).json({ message: 'Le texte est requis' });
      }

      const todo = await Todo.create({
        text: text,
        date: date,
        completed: false,
        user_id: req.sub
      });

      return res.status(201).json(todo);

    } catch (error) {
      console.error('ADD TODO: ', error);

      if (error.name === 'ValidationError' || error.name === 'CastError') {
        return res.status(400).json({ message: 'Données invalides' });
      }

      return res.status(500).json({ message: 'Erreur serveur' });
    }
  },

  // Récupération des tâches de l'utilisateur connecté
  getAllTodo: async (req, res) => {
    try {
      const { Todo } = req.app.locals.models;

      const todos = await Todo.find({ user_id: req.sub })
        .sort({ date: 1 })
        .select('-user_id');

      return res.status(200).json(todos);

    } catch (error) {
      console.error('GET ALL TODO: ', error);
      return res.status(500).json({ message: 'Erreur serveur' });
    }
  },

  // Modification d'une tâche
  editTodo: async (req, res) => {
    try {
      const { Todo } = req.app.locals.models;
      const data = req.body;

      if (!mongoose.isObjectIdOrHexString(req.params.id)) {
        return res.status(404).json({ message: 'Tâche introuvable' });
      }

      // Vérification de l'identifiant et du propriétaire
      const todo = await Todo.findOne({
        _id: req.params.id,
        user_id: req.sub
      });

      if (!todo) {
        return res.status(404).json({ message: 'Tâche introuvable' });
      }

      // Modification uniquement des champs transmis
      if (data.completed !== undefined) {
        todo.completed = Boolean(data.completed);
      }

      if (data.text) todo.text = data.text;
      if (data.date) todo.date = data.date;

      await todo.save();

      return res.status(200).json(todo);

    } catch (error) {
      console.error('UPDATE TODO: ', error);

      if (error.name === 'ValidationError' || error.name === 'CastError') {
        return res.status(400).json({ message: 'Données invalides' });
      }

      return res.status(500).json({ message: 'Erreur serveur' });
    }
  },

  // Suppression d'une tâche
  deleteTodo: async (req, res) => {
    try {
      const { Todo } = req.app.locals.models;

      if (!mongoose.isObjectIdOrHexString(req.params.id)) {
        return res.status(404).json({ message: 'Tâche introuvable' });
      }

      const result = await Todo.deleteOne({
        _id: req.params.id,
        user_id: req.sub
      });

      if (result.deletedCount === 0) {
        return res.status(404).json({ message: 'Tâche introuvable' });
      }

      return res.status(200).json({ id: req.params.id });

    } catch (error) {
      console.error('DELETE TODO: ', error);
      return res.status(500).json({ message: 'Erreur serveur' });
    }
  },

  // Recherche textuelle dans les tâches de l'utilisateur
  getSearchTodo: async (req, res) => {
    try {
      const { Todo } = req.app.locals.models;

      if (typeof req.query.q !== 'string') {
        return res.status(400).json({
          message: 'Paramètre de recherche q requis'
        });
      }

      // Conservation uniquement des lettres, chiffres et espaces
      const term = req.query.q
        .replace(/[^\p{L}\p{N} ]/gu, ' ')
        .trim();

      if (term === '') {
        return res.status(400).json({
          message: 'Paramètre de recherche q requis'
        });
      }

      // Recherche à l'aide de l'index textuel MongoDB
      const todos = await Todo.find({
        user_id: req.sub,
        $text: { $search: term }
      })
        .sort({ date: 1 })
        .select('-user_id');

      return res.status(200).json(todos);

    } catch (error) {
      console.error('SEARCH TODO: ', error);
      return res.status(500).json({ message: 'Erreur serveur' });
    }
  }
};

module.exports = TodoController;
